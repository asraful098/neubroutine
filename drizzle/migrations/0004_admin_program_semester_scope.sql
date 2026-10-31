ALTER TABLE public.user_roles
  ADD COLUMN program_id uuid REFERENCES public.programs(id) ON DELETE CASCADE,
  ADD COLUMN semester_id uuid REFERENCES public.semesters(id) ON DELETE CASCADE;
ALTER TABLE public.user_roles DROP CONSTRAINT IF EXISTS user_roles_user_id_role_department_id_key;
CREATE UNIQUE INDEX user_roles_scope_uniq ON public.user_roles (user_id, role,
  COALESCE(department_id, '00000000-0000-0000-0000-000000000000'::uuid),
  COALESCE(program_id, '00000000-0000-0000-0000-000000000000'::uuid),
  COALESCE(semester_id, '00000000-0000-0000-0000-000000000000'::uuid));

-- Department-wide access: super admins, or dept admins with no semester scope
CREATE OR REPLACE FUNCTION public.can_manage_department(_user_id uuid, _dept uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.is_super_admin(_user_id) OR EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = 'dept_admin' AND department_id = _dept AND semester_id IS NULL)
$$;

-- Any admin role inside the department (used for reading admin-only lists)
CREATE OR REPLACE FUNCTION public.is_admin_in_department(_user_id uuid, _dept uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.is_super_admin(_user_id) OR EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = 'dept_admin' AND department_id = _dept)
$$;
GRANT EXECUTE ON FUNCTION public.is_admin_in_department(uuid, uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.can_manage_semester(_user_id uuid, _semester uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.can_manage_department(_user_id, public.dept_of_semester(_semester)) OR EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = 'dept_admin' AND semester_id = _semester)
$$;
GRANT EXECUTE ON FUNCTION public.can_manage_semester(uuid, uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.semester_of_section(_id uuid)
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT semester_id FROM public.sections WHERE id = _id
$$;

DROP POLICY IF EXISTS "manage sections" ON public.sections;
CREATE POLICY "manage sections" ON public.sections FOR ALL TO authenticated
  USING (public.can_manage_semester(auth.uid(), semester_id))
  WITH CHECK (public.can_manage_semester(auth.uid(), semester_id));

DROP POLICY IF EXISTS "admins manage sessions" ON public.class_sessions;
CREATE POLICY "admins manage sessions" ON public.class_sessions FOR ALL TO authenticated
  USING (public.can_manage_semester(auth.uid(), public.semester_of_section(section_id)))
  WITH CHECK (public.can_manage_semester(auth.uid(), public.semester_of_section(section_id)));

DROP POLICY IF EXISTS "manage courses" ON public.courses;
CREATE POLICY "manage courses" ON public.courses FOR ALL TO authenticated
  USING (CASE WHEN semester_id IS NULL THEN public.can_manage_department(auth.uid(), department_id) ELSE public.can_manage_semester(auth.uid(), semester_id) END)
  WITH CHECK (CASE WHEN semester_id IS NULL THEN public.can_manage_department(auth.uid(), department_id) ELSE public.can_manage_semester(auth.uid(), semester_id) END);
DROP POLICY IF EXISTS "read own department courses" ON public.courses;
CREATE POLICY "read own department courses" ON public.courses FOR SELECT TO authenticated
  USING (public.is_admin_in_department(auth.uid(), department_id) OR department_id = (SELECT p.department_id FROM public.profiles p WHERE p.id = auth.uid()));

DROP POLICY IF EXISTS "admins read teachers" ON public.teachers;
CREATE POLICY "admins read teachers" ON public.teachers FOR SELECT TO authenticated
  USING (CASE WHEN department_id IS NULL THEN public.is_any_admin(auth.uid()) ELSE public.is_admin_in_department(auth.uid(), department_id) END);

DROP POLICY IF EXISTS "read published routine" ON public.routine_versions;
CREATE POLICY "read published routine" ON public.routine_versions FOR SELECT TO authenticated
  USING (section_id = (SELECT profiles.section_id FROM public.profiles WHERE profiles.id = auth.uid())
    OR public.can_manage_semester(auth.uid(), public.semester_of_section(section_id)));

-- Publish / restore respect semester scope
CREATE OR REPLACE FUNCTION public.publish_routine(_section uuid, _summary text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
declare _dept uuid; _next int; _snap jsonb; _id uuid;
begin
  _dept := public.dept_of_section(_section);
  if not public.can_manage_semester(auth.uid(), public.semester_of_section(_section)) then raise exception 'Not authorized'; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', cs.id, 'day_of_week', cs.day_of_week,
    'start_time', to_char(cs.start_time, 'HH24:MI'), 'end_time', to_char(cs.end_time, 'HH24:MI'),
    'room', cs.room, 'notes', cs.notes, 'status', cs.status,
    'course_id', c.id, 'course_code', c.code, 'course_title', c.title,
    'teacher_id', t.id, 'teacher_name', t.name, 'teacher_initials', t.initials
  ) order by cs.day_of_week, cs.start_time), '[]'::jsonb) into _snap
  from public.class_sessions cs join public.courses c on c.id = cs.course_id
  left join public.teachers t on t.id = cs.teacher_id
  where cs.section_id = _section;
  select coalesce(max(version_no), 0) + 1 into _next from public.routine_versions where section_id = _section;
  insert into public.routine_versions (section_id, version_no, snapshot, summary, published_by)
  values (_section, _next, _snap, _summary, auth.uid()) returning id into _id;
  insert into public.admin_activity_logs (actor_id, action, entity, department_id, details)
  values (auth.uid(), 'routine_published', 'routine_versions', _dept, jsonb_build_object('section_id', _section, 'version', _next));
  return _id;
end $$;

CREATE OR REPLACE FUNCTION public.restore_routine_version(_version uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
declare v record;
begin
  select * into v from public.routine_versions where id = _version;
  if v is null then raise exception 'Version not found'; end if;
  if not public.can_manage_semester(auth.uid(), public.semester_of_section(v.section_id)) then raise exception 'Not authorized'; end if;
  delete from public.class_sessions where section_id = v.section_id;
  insert into public.class_sessions (section_id, day_of_week, course_id, teacher_id, room, start_time, end_time, notes, status)
  select v.section_id, (e->>'day_of_week')::smallint, (e->>'course_id')::uuid,
    case when exists (select 1 from public.teachers where id = (e->>'teacher_id')::uuid) then (e->>'teacher_id')::uuid else null end,
    coalesce(e->>'room',''), (e->>'start_time')::time, (e->>'end_time')::time, e->>'notes', coalesce(e->>'status','scheduled')
  from jsonb_array_elements(v.snapshot) e
  where exists (select 1 from public.courses where id = (e->>'course_id')::uuid);
  return public.publish_routine(v.section_id, 'Restored from version ' || v.version_no);
end $$;

CREATE OR REPLACE FUNCTION public.grant_admin_scoped(_email text, _role public.app_role, _department uuid, _program uuid, _semester uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
declare _uid uuid; _count int;
begin
  if not public.is_super_admin(auth.uid()) then raise exception 'Not authorized'; end if;
  if coalesce(trim(_email), '') = '' then raise exception 'Email is required'; end if;
  select id into _uid from public.profiles where lower(email) = lower(trim(_email));
  if _uid is null then raise exception 'No registered account found for that email'; end if;
  if _role = 'super_admin' then
    insert into public.user_roles (user_id, role) values (_uid, 'super_admin') on conflict do nothing;
  else
    if _department is null or _program is null or _semester is null then raise exception 'Program, department and semester are required'; end if;
    if not exists (select 1 from public.programs where id = _program and department_id = _department) then raise exception 'Program does not belong to this department'; end if;
    if not exists (select 1 from public.semesters where id = _semester and program_id = _program) then raise exception 'Semester does not belong to this program'; end if;
    -- serialize concurrent grants for the same combination
    perform pg_advisory_xact_lock(hashtext('admin_scope:' || _program || _department || _semester));
    if exists (select 1 from public.user_roles where user_id = _uid and role = 'dept_admin' and department_id = _department and program_id = _program and semester_id = _semester) then
      raise exception 'This person already has access for that program, department and semester';
    end if;
    select count(*) into _count from public.user_roles
      where role = 'dept_admin' and department_id = _department and program_id = _program and semester_id = _semester;
    if _count >= 2 then raise exception 'This program, department, and semester already have the maximum of 2 administrators.'; end if;
    insert into public.user_roles (user_id, role, department_id, program_id, semester_id) values (_uid, 'dept_admin', _department, _program, _semester);
  end if;
  insert into public.admin_activity_logs (actor_id, action, entity, department_id, details)
  values (auth.uid(), 'role_granted', 'user_roles', _department,
    jsonb_build_object('email', _email, 'role', _role, 'program_id', _program, 'semester_id', _semester));
end $$;
GRANT EXECUTE ON FUNCTION public.grant_admin_scoped(text, public.app_role, uuid, uuid, uuid) TO authenticated;

-- Database-level guard for the 2-admin limit (covers any write path)
CREATE OR REPLACE FUNCTION public.enforce_admin_scope_limit() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
begin
  if NEW.role = 'dept_admin' and NEW.semester_id is not null then
    perform pg_advisory_xact_lock(hashtext('admin_scope:' || NEW.program_id || NEW.department_id || NEW.semester_id));
    if (select count(*) from public.user_roles where role = 'dept_admin' and department_id = NEW.department_id
        and program_id = NEW.program_id and semester_id = NEW.semester_id and id <> NEW.id) >= 2 then
      raise exception 'This program, department, and semester already have the maximum of 2 administrators.';
    end if;
  end if;
  return NEW;
end $$;
CREATE TRIGGER user_roles_scope_limit BEFORE INSERT OR UPDATE ON public.user_roles
FOR EACH ROW EXECUTE FUNCTION public.enforce_admin_scope_limit();

DROP FUNCTION public.list_admins();
CREATE FUNCTION public.list_admins()
RETURNS TABLE (role_id uuid, user_id uuid, email text, full_name text, role public.app_role, department_id uuid, program_id uuid, semester_id uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT r.id, r.user_id, p.email, p.full_name, r.role, r.department_id, r.program_id, r.semester_id
  FROM public.user_roles r LEFT JOIN public.profiles p ON p.id = r.user_id
  WHERE public.is_super_admin(auth.uid())
  ORDER BY r.created_at
$$;
GRANT EXECUTE ON FUNCTION public.list_admins() TO authenticated;
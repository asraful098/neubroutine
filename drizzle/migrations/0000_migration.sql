
-- ===== Enums =====
create type public.app_role as enum ('super_admin', 'dept_admin');

-- ===== Core academic structure =====
create table public.departments (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  description text,
  is_active boolean not null default true,
  teaching_days smallint[] not null default '{0,1,2,3,4}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select on public.departments to anon, authenticated;
grant insert, update, delete on public.departments to authenticated;
grant all on public.departments to service_role;

create table public.programs (
  id uuid primary key default gen_random_uuid(),
  department_id uuid not null references public.departments(id) on delete cascade,
  name text not null,
  code text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (department_id, name)
);
create index on public.programs(department_id);
grant select on public.programs to anon, authenticated;
grant insert, update, delete on public.programs to authenticated;
grant all on public.programs to service_role;

create table public.semesters (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references public.programs(id) on delete cascade,
  label text not null,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (program_id, label)
);
create index on public.semesters(program_id);
grant select on public.semesters to anon, authenticated;
grant insert, update, delete on public.semesters to authenticated;
grant all on public.semesters to service_role;

create table public.sections (
  id uuid primary key default gen_random_uuid(),
  semester_id uuid not null references public.semesters(id) on delete cascade,
  name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (semester_id, name)
);
create index on public.sections(semester_id);
grant select on public.sections to anon, authenticated;
grant insert, update, delete on public.sections to authenticated;
grant all on public.sections to service_role;

create table public.courses (
  id uuid primary key default gen_random_uuid(),
  department_id uuid not null references public.departments(id) on delete cascade,
  code text not null,
  title text not null,
  credits numeric(4,2),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (department_id, code)
);
create index on public.courses(department_id);
create index courses_search_idx on public.courses using gin (to_tsvector('simple', code || ' ' || title));
grant select on public.courses to authenticated;
grant insert, update, delete on public.courses to authenticated;
grant all on public.courses to service_role;

create table public.teachers (
  id uuid primary key default gen_random_uuid(),
  department_id uuid references public.departments(id) on delete set null,
  name text not null,
  initials text,
  email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.teachers(department_id);
grant select on public.teachers to authenticated;
grant insert, update, delete on public.teachers to authenticated;
grant all on public.teachers to service_role;

-- ===== Users =====
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text,
  department_id uuid references public.departments(id) on delete set null,
  program_id uuid references public.programs(id) on delete set null,
  semester_id uuid references public.semesters(id) on delete set null,
  section_id uuid references public.sections(id) on delete set null,
  preferred_language text not null default 'en',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, update on public.profiles to authenticated;
grant all on public.profiles to service_role;

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  department_id uuid references public.departments(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, role, department_id)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;

-- ===== Routines =====
create table public.class_sessions (
  id uuid primary key default gen_random_uuid(),
  section_id uuid not null references public.sections(id) on delete cascade,
  day_of_week smallint not null check (day_of_week between 0 and 6),
  course_id uuid not null references public.courses(id) on delete restrict,
  teacher_id uuid references public.teachers(id) on delete set null,
  room text not null default '',
  start_time time not null,
  end_time time not null,
  notes text,
  status text not null default 'scheduled' check (status in ('scheduled','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_time > start_time)
);
create index on public.class_sessions(section_id, day_of_week);
grant select, insert, update, delete on public.class_sessions to authenticated;
grant all on public.class_sessions to service_role;

create table public.routine_versions (
  id uuid primary key default gen_random_uuid(),
  section_id uuid not null references public.sections(id) on delete cascade,
  version_no int not null,
  snapshot jsonb not null default '[]',
  summary text,
  published_by uuid,
  published_at timestamptz not null default now(),
  restored_from uuid references public.routine_versions(id) on delete set null,
  unique (section_id, version_no)
);
create index on public.routine_versions(section_id, published_at desc);
grant select on public.routine_versions to authenticated;
grant all on public.routine_versions to service_role;

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  message text not null,
  kind text not null default 'general' check (kind in ('general','cancellation','room_change','schedule_change','notice')),
  department_id uuid references public.departments(id) on delete cascade,
  program_id uuid references public.programs(id) on delete cascade,
  semester_id uuid references public.semesters(id) on delete cascade,
  section_id uuid references public.sections(id) on delete cascade,
  is_published boolean not null default true,
  publish_at timestamptz not null default now(),
  expires_at timestamptz,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.announcements(department_id, publish_at desc);
grant select, insert, update, delete on public.announcements to authenticated;
grant all on public.announcements to service_role;

create table public.admin_activity_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid,
  action text not null,
  entity text,
  department_id uuid,
  details jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index on public.admin_activity_logs(created_at desc);
grant select, insert on public.admin_activity_logs to authenticated;
grant all on public.admin_activity_logs to service_role;

create table public.app_settings (
  id int primary key default 1 check (id = 1),
  timezone text not null default 'Asia/Dhaka',
  time_format text not null default '12h' check (time_format in ('12h','24h')),
  updated_at timestamptz not null default now()
);
insert into public.app_settings (id) values (1);
grant select on public.app_settings to anon, authenticated;
grant update on public.app_settings to authenticated;
grant all on public.app_settings to service_role;

-- ===== Helper functions =====
create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

create or replace function public.is_super_admin(_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.has_role(_user_id, 'super_admin')
$$;

create or replace function public.is_any_admin(_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id)
$$;

create or replace function public.can_manage_department(_user_id uuid, _dept uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_super_admin(_user_id) or exists (
    select 1 from public.user_roles
    where user_id = _user_id and role = 'dept_admin' and department_id = _dept)
$$;

create or replace function public.dept_of_program(_id uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select department_id from public.programs where id = _id
$$;
create or replace function public.dept_of_semester(_id uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select p.department_id from public.semesters s join public.programs p on p.id = s.program_id where s.id = _id
$$;
create or replace function public.dept_of_section(_id uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select p.department_id from public.sections x
  join public.semesters s on s.id = x.semester_id
  join public.programs p on p.id = s.program_id where x.id = _id
$$;

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin new.updated_at = now(); return new; end $$;

do $$ declare t text; begin
  foreach t in array array['departments','programs','semesters','sections','courses','teachers','profiles','class_sessions','announcements','app_settings'] loop
    execute format('create trigger touch_%1$s before update on public.%1$s for each row execute function public.touch_updated_at()', t);
  end loop;
end $$;

-- Profile on signup
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''), new.email)
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- ===== RLS =====
alter table public.departments enable row level security;
alter table public.programs enable row level security;
alter table public.semesters enable row level security;
alter table public.sections enable row level security;
alter table public.courses enable row level security;
alter table public.teachers enable row level security;
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.class_sessions enable row level security;
alter table public.routine_versions enable row level security;
alter table public.announcements enable row level security;
alter table public.admin_activity_logs enable row level security;
alter table public.app_settings enable row level security;

-- Structure: anyone can read; admins manage
create policy "read departments" on public.departments for select using (true);
create policy "super manage departments" on public.departments for insert to authenticated with check (public.is_super_admin(auth.uid()));
create policy "admins update departments" on public.departments for update to authenticated using (public.can_manage_department(auth.uid(), id));
create policy "super delete departments" on public.departments for delete to authenticated using (public.is_super_admin(auth.uid()));

create policy "read programs" on public.programs for select using (true);
create policy "manage programs" on public.programs for all to authenticated
  using (public.can_manage_department(auth.uid(), department_id))
  with check (public.can_manage_department(auth.uid(), department_id));

create policy "read semesters" on public.semesters for select using (true);
create policy "manage semesters" on public.semesters for all to authenticated
  using (public.can_manage_department(auth.uid(), public.dept_of_program(program_id)))
  with check (public.can_manage_department(auth.uid(), public.dept_of_program(program_id)));

create policy "read sections" on public.sections for select using (true);
create policy "manage sections" on public.sections for all to authenticated
  using (public.can_manage_department(auth.uid(), public.dept_of_semester(semester_id)))
  with check (public.can_manage_department(auth.uid(), public.dept_of_semester(semester_id)));

create policy "read courses" on public.courses for select to authenticated using (true);
create policy "manage courses" on public.courses for all to authenticated
  using (public.can_manage_department(auth.uid(), department_id))
  with check (public.can_manage_department(auth.uid(), department_id));

create policy "read teachers" on public.teachers for select to authenticated using (true);
create policy "manage teachers" on public.teachers for all to authenticated
  using (case when department_id is null then public.is_super_admin(auth.uid()) else public.can_manage_department(auth.uid(), department_id) end)
  with check (case when department_id is null then public.is_super_admin(auth.uid()) else public.can_manage_department(auth.uid(), department_id) end);

-- Profiles
create policy "own profile read" on public.profiles for select to authenticated using (id = auth.uid() or public.is_super_admin(auth.uid()));
create policy "own profile update" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Roles: read own; super admin read all. Writes via security definer functions only.
create policy "read own roles" on public.user_roles for select to authenticated using (user_id = auth.uid() or public.is_super_admin(auth.uid()));

-- Draft sessions: admins only
create policy "admins manage sessions" on public.class_sessions for all to authenticated
  using (public.can_manage_department(auth.uid(), public.dept_of_section(section_id)))
  with check (public.can_manage_department(auth.uid(), public.dept_of_section(section_id)));

-- Published routines: own section or admins
create policy "read published routine" on public.routine_versions for select to authenticated using (
  section_id = (select section_id from public.profiles where id = auth.uid())
  or public.can_manage_department(auth.uid(), public.dept_of_section(section_id))
);

-- Announcements
create policy "read relevant announcements" on public.announcements for select to authenticated using (
  (department_id is null and created_by is null and false)
  or (department_id is not null and public.can_manage_department(auth.uid(), department_id))
  or (department_id is null and public.is_super_admin(auth.uid()))
  or (
    is_published and publish_at <= now() and (expires_at is null or expires_at > now())
    and exists (select 1 from public.profiles p where p.id = auth.uid()
      and (announcements.department_id is null or announcements.department_id = p.department_id)
      and (announcements.program_id is null or announcements.program_id = p.program_id)
      and (announcements.semester_id is null or announcements.semester_id = p.semester_id)
      and (announcements.section_id is null or announcements.section_id = p.section_id))
  )
);
create policy "manage announcements" on public.announcements for all to authenticated
  using (case when department_id is null then public.is_super_admin(auth.uid()) else public.can_manage_department(auth.uid(), department_id) end)
  with check (case when department_id is null then public.is_super_admin(auth.uid()) else public.can_manage_department(auth.uid(), department_id) end);

-- Logs
create policy "admins read logs" on public.admin_activity_logs for select to authenticated using (
  public.is_super_admin(auth.uid()) or (department_id is not null and public.can_manage_department(auth.uid(), department_id)));
create policy "admins write logs" on public.admin_activity_logs for insert to authenticated with check (
  public.is_any_admin(auth.uid()) and actor_id = auth.uid());

-- Settings
create policy "read settings" on public.app_settings for select using (true);
create policy "super update settings" on public.app_settings for update to authenticated using (public.is_super_admin(auth.uid()));

-- ===== RPCs =====
create or replace function public.claim_first_admin()
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return false; end if;
  if exists (select 1 from public.user_roles where role = 'super_admin') then return false; end if;
  insert into public.user_roles (user_id, role) values (auth.uid(), 'super_admin');
  insert into public.admin_activity_logs (actor_id, action, entity) values (auth.uid(), 'initial_admin_claimed', 'user_roles');
  return true;
end $$;
grant execute on function public.claim_first_admin() to authenticated;

create or replace function public.admin_exists()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where role = 'super_admin')
$$;
grant execute on function public.admin_exists() to authenticated, anon;

create or replace function public.grant_admin_role(_email text, _role public.app_role, _department uuid)
returns void language plpgsql security definer set search_path = public as $$
declare _uid uuid;
begin
  if not public.is_super_admin(auth.uid()) then raise exception 'Not authorized'; end if;
  select id into _uid from public.profiles where lower(email) = lower(_email);
  if _uid is null then raise exception 'No account found for that email'; end if;
  if _role = 'dept_admin' and _department is null then raise exception 'Department required'; end if;
  insert into public.user_roles (user_id, role, department_id)
  values (_uid, _role, case when _role = 'dept_admin' then _department else null end)
  on conflict do nothing;
  insert into public.admin_activity_logs (actor_id, action, entity, department_id, details)
  values (auth.uid(), 'role_granted', 'user_roles', _department, jsonb_build_object('email', _email, 'role', _role));
end $$;
grant execute on function public.grant_admin_role(text, public.app_role, uuid) to authenticated;

create or replace function public.revoke_admin_role(_role_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare r record;
begin
  if not public.is_super_admin(auth.uid()) then raise exception 'Not authorized'; end if;
  select * into r from public.user_roles where id = _role_id;
  if r.user_id = auth.uid() and r.role = 'super_admin' then raise exception 'You cannot remove your own super admin role'; end if;
  delete from public.user_roles where id = _role_id;
  insert into public.admin_activity_logs (actor_id, action, entity, department_id, details)
  values (auth.uid(), 'role_revoked', 'user_roles', r.department_id, jsonb_build_object('user_id', r.user_id, 'role', r.role));
end $$;
grant execute on function public.revoke_admin_role(uuid) to authenticated;

create or replace function public.list_admins()
returns table (role_id uuid, user_id uuid, email text, full_name text, role public.app_role, department_id uuid)
language sql stable security definer set search_path = public as $$
  select r.id, r.user_id, p.email, p.full_name, r.role, r.department_id
  from public.user_roles r left join public.profiles p on p.id = r.user_id
  where public.is_super_admin(auth.uid())
  order by r.created_at
$$;
grant execute on function public.list_admins() to authenticated;

create or replace function public.publish_routine(_section uuid, _summary text)
returns uuid language plpgsql security definer set search_path = public as $$
declare _dept uuid; _next int; _snap jsonb; _id uuid;
begin
  _dept := public.dept_of_section(_section);
  if not public.can_manage_department(auth.uid(), _dept) then raise exception 'Not authorized'; end if;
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
  values (auth.uid(), 'routine_published', 'routine_versions', _dept,
    jsonb_build_object('section_id', _section, 'version', _next, 'sessions', jsonb_array_length(_snap), 'summary', _summary));
  return _id;
end $$;
grant execute on function public.publish_routine(uuid, text) to authenticated;

create or replace function public.restore_routine_version(_version uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare v record; _dept uuid; _id uuid;
begin
  select * into v from public.routine_versions where id = _version;
  if v is null then raise exception 'Version not found'; end if;
  _dept := public.dept_of_section(v.section_id);
  if not public.can_manage_department(auth.uid(), _dept) then raise exception 'Not authorized'; end if;
  delete from public.class_sessions where section_id = v.section_id;
  insert into public.class_sessions (section_id, day_of_week, course_id, teacher_id, room, start_time, end_time, notes, status)
  select v.section_id, (e->>'day_of_week')::smallint, (e->>'course_id')::uuid,
    case when exists (select 1 from public.teachers where id = (e->>'teacher_id')::uuid) then (e->>'teacher_id')::uuid else null end,
    coalesce(e->>'room',''), (e->>'start_time')::time, (e->>'end_time')::time, e->>'notes', coalesce(e->>'status','scheduled')
  from jsonb_array_elements(v.snapshot) e
  where exists (select 1 from public.courses where id = (e->>'course_id')::uuid);
  _id := public.publish_routine(v.section_id, 'Restored from version ' || v.version_no);
  update public.routine_versions set restored_from = _version where id = _id;
  insert into public.admin_activity_logs (actor_id, action, entity, department_id, details)
  values (auth.uid(), 'routine_restored', 'routine_versions', _dept, jsonb_build_object('from_version', v.version_no));
  return _id;
end $$;
grant execute on function public.restore_routine_version(uuid) to authenticated;

-- Realtime
alter publication supabase_realtime add table public.routine_versions;
alter publication supabase_realtime add table public.announcements;

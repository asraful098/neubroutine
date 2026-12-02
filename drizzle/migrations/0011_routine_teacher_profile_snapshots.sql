CREATE OR REPLACE FUNCTION public.publish_routine(_section uuid, _summary text)
 RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare _dept uuid; _next int; _snap jsonb; _id uuid;
begin
  _dept := public.dept_of_section(_section);
  if not public.can_manage_semester(auth.uid(), public.semester_of_section(_section)) then raise exception 'Not authorized'; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', cs.id, 'day_of_week', cs.day_of_week,
    'start_time', to_char(cs.start_time, 'HH24:MI'), 'end_time', to_char(cs.end_time, 'HH24:MI'),
    'room', cs.room, 'notes', cs.notes, 'status', cs.status,
    'course_id', c.id, 'course_code', c.code, 'course_title', c.title,
    'teacher_id', t.id, 'teacher_name', t.name, 'teacher_initials', t.initials,
    'teacher_designation', t.designation, 'teacher_department', d.name
  ) order by cs.day_of_week, cs.start_time), '[]'::jsonb) into _snap
  from public.class_sessions cs join public.courses c on c.id = cs.course_id
  left join public.teachers t on t.id = cs.teacher_id
  left join public.departments d on d.id = t.department_id
  where cs.section_id = _section;
  select coalesce(max(version_no), 0) + 1 into _next from public.routine_versions where section_id = _section;
  insert into public.routine_versions (section_id, version_no, snapshot, summary, published_by)
  values (_section, _next, _snap, _summary, auth.uid()) returning id into _id;
  insert into public.admin_activity_logs (actor_id, action, entity, department_id, details)
  values (auth.uid(), 'routine_published', 'routine_versions', _dept, jsonb_build_object('section_id', _section, 'version', _next));
  return _id;
end $function$;
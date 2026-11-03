CREATE TABLE public.class_updates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  department_id uuid NOT NULL REFERENCES public.departments(id) ON DELETE CASCADE,
  program_id uuid REFERENCES public.programs(id) ON DELETE CASCADE,
  semester_id uuid REFERENCES public.semesters(id) ON DELETE CASCADE,
  section_id uuid REFERENCES public.sections(id) ON DELETE CASCADE,
  class_date date NOT NULL,
  update_type text NOT NULL CHECK (update_type IN ('class_test','cancelled','time_changed','room_changed','extra_class','assignment','exam_quiz','general')),
  title text NOT NULL,
  description text,
  original_start_time time,
  original_end_time time,
  original_room text,
  new_start_time time,
  new_end_time time,
  new_room text,
  publish_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','resolved')),
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX class_updates_section_date_idx ON public.class_updates (section_id, class_date);
CREATE INDEX class_updates_semester_date_idx ON public.class_updates (semester_id, class_date);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.class_updates TO authenticated;
GRANT ALL ON public.class_updates TO service_role;

ALTER TABLE public.class_updates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admins manage class updates"
ON public.class_updates
FOR ALL
TO authenticated
USING (can_manage_semester(auth.uid(), semester_id) OR (semester_id IS NULL AND can_manage_department(auth.uid(), department_id)))
WITH CHECK (can_manage_semester(auth.uid(), semester_id) OR (semester_id IS NULL AND can_manage_department(auth.uid(), department_id)));

CREATE POLICY "students read relevant class updates"
ON public.class_updates
FOR SELECT
TO authenticated
USING (
  status = 'active'
  AND publish_at <= now()
  AND (expires_at IS NULL OR expires_at > now())
  AND (
    section_id = (SELECT p.section_id FROM public.profiles p WHERE p.id = auth.uid())
    OR section_id IN (SELECT e.section_id FROM public.student_extra_semesters e WHERE e.user_id = auth.uid())
  )
);

CREATE TRIGGER class_updates_touch_updated_at
BEFORE UPDATE ON public.class_updates
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

ALTER PUBLICATION supabase_realtime ADD TABLE public.class_updates;
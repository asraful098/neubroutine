ALTER TABLE public.courses
  ADD COLUMN program_id uuid REFERENCES public.programs(id) ON DELETE SET NULL,
  ADD COLUMN semester_id uuid REFERENCES public.semesters(id) ON DELETE SET NULL,
  ADD COLUMN course_type text NOT NULL DEFAULT 'theory' CHECK (course_type IN ('theory','lab','project'));
CREATE INDEX ON public.courses(program_id);
CREATE INDEX ON public.courses(semester_id);
ALTER TABLE public.courses DROP CONSTRAINT IF EXISTS courses_department_id_code_key;
CREATE UNIQUE INDEX courses_scope_code_uniq ON public.courses (
  department_id,
  COALESCE(program_id, '00000000-0000-0000-0000-000000000000'::uuid),
  COALESCE(semester_id, '00000000-0000-0000-0000-000000000000'::uuid),
  upper(code));

CREATE OR REPLACE FUNCTION public.validate_course_scope() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.semester_id IS NOT NULL AND NEW.program_id IS NULL THEN
    RAISE EXCEPTION 'A semester requires a program';
  END IF;
  IF NEW.program_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.programs WHERE id = NEW.program_id AND department_id = NEW.department_id) THEN
    RAISE EXCEPTION 'Program does not belong to this department';
  END IF;
  IF NEW.semester_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.semesters WHERE id = NEW.semester_id AND program_id = NEW.program_id) THEN
    RAISE EXCEPTION 'Semester does not belong to this program';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER courses_validate_scope BEFORE INSERT OR UPDATE ON public.courses
FOR EACH ROW EXECUTE FUNCTION public.validate_course_scope();
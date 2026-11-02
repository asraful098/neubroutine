CREATE TABLE public.student_extra_semesters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  section_id uuid NOT NULL REFERENCES public.sections(id) ON DELETE CASCADE,
  label text NOT NULL DEFAULT 'retake' CHECK (label IN ('retake', 'improvement', 'other')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, section_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.student_extra_semesters TO authenticated;
GRANT ALL ON public.student_extra_semesters TO service_role;

ALTER TABLE public.student_extra_semesters ENABLE ROW LEVEL SECURITY;

CREATE POLICY "students manage own extra semesters"
ON public.student_extra_semesters
FOR ALL
TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());
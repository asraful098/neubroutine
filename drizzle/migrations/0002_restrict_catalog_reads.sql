DROP POLICY IF EXISTS "read courses" ON public.courses;
CREATE POLICY "read own department courses" ON public.courses FOR SELECT TO authenticated
USING (public.can_manage_department(auth.uid(), department_id) OR department_id = (SELECT p.department_id FROM public.profiles p WHERE p.id = auth.uid()));

DROP POLICY IF EXISTS "read departments" ON public.departments;
CREATE POLICY "signed-in read departments" ON public.departments FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "read programs" ON public.programs;
CREATE POLICY "signed-in read programs" ON public.programs FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "read semesters" ON public.semesters;
CREATE POLICY "signed-in read semesters" ON public.semesters FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "read sections" ON public.sections;
CREATE POLICY "signed-in read sections" ON public.sections FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "read settings" ON public.app_settings;
CREATE POLICY "signed-in read settings" ON public.app_settings FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);
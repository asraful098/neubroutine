DROP POLICY IF EXISTS "read teachers" ON public.teachers;
CREATE POLICY "admins read teachers" ON public.teachers FOR SELECT TO authenticated
USING (CASE WHEN department_id IS NULL THEN public.is_any_admin(auth.uid()) ELSE public.can_manage_department(auth.uid(), department_id) END);
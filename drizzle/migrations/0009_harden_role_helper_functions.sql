CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$ select _user_id = auth.uid() and exists (select 1 from public.user_roles where user_id = _user_id and role = _role) $$;

CREATE OR REPLACE FUNCTION public.is_any_admin(_user_id uuid)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$ select _user_id = auth.uid() and exists (select 1 from public.user_roles where user_id = _user_id) $$;

CREATE OR REPLACE FUNCTION public.is_admin_in_department(_user_id uuid, _dept uuid)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$ SELECT _user_id = auth.uid() AND (public.is_super_admin(_user_id) OR EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = 'dept_admin' AND department_id = _dept)) $$;

CREATE OR REPLACE FUNCTION public.claim_first_admin()
 RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$ begin return false; end $$;

REVOKE EXECUTE ON FUNCTION public.claim_first_admin() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, app_role) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_super_admin(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_any_admin(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_admin_in_department(uuid, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.dept_of_program(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.dept_of_section(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.semester_of_section(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, app_role), public.is_super_admin(uuid), public.is_any_admin(uuid),
  public.is_admin_in_department(uuid, uuid), public.dept_of_program(uuid), public.dept_of_section(uuid),
  public.semester_of_section(uuid) TO authenticated, service_role;
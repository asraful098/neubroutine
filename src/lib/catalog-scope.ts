export type CatalogRole = { role: string; department_id: string | null; semester_id: string | null };
export function managesDepartment(roles: CatalogRole[], id: string) {
  return roles.some((r) => r.role === "super_admin" || (r.role === "dept_admin" && r.department_id === id && r.semester_id === null));
}
export function managesSemester(roles: CatalogRole[], semester: { id: string; program_id: string }, programs: { id: string; department_id: string }[]) {
  const department = programs.find((p) => p.id === semester.program_id)?.department_id;
  return (!!department && managesDepartment(roles, department)) || roles.some((r) => r.role === "dept_admin" && r.semester_id === semester.id);
}
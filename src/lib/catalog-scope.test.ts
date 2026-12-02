import { describe, expect, it } from "vitest";
import { managesDepartment, managesSemester } from "./catalog-scope";
describe("catalog import permissions", () => {
  const programs = [{ id: "p", department_id: "d" }];
  it("students cannot manage teachers or courses", () => {
    expect(managesDepartment([], "d")).toBe(false);
    expect(managesSemester([], { id: "s", program_id: "p" }, programs)).toBe(false);
  });
  it("semester admins can import only their semester, not teachers", () => {
    const roles = [{ role: "dept_admin", department_id: "d", semester_id: "s" }];
    expect(managesDepartment(roles, "d")).toBe(false);
    expect(managesSemester(roles, { id: "s", program_id: "p" }, programs)).toBe(true);
    expect(managesSemester(roles, { id: "other", program_id: "p" }, programs)).toBe(false);
  });
  it("department admins cannot import into other departments", () => {
    const roles = [{ role: "dept_admin", department_id: "d", semester_id: null }];
    expect(managesDepartment(roles, "d")).toBe(true);
    expect(managesDepartment(roles, "other")).toBe(false);
  });
});
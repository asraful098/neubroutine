import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { validateCourseImport, validateTeacherImport } from "./catalog-import";
import { managesDepartment, managesSemester } from "./catalog-scope";

export const processCatalogCsv = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { kind: "courses" | "teachers"; text: string; confirm: boolean }) => {
    if (!input || !["courses", "teachers"].includes(input.kind) || typeof input.text !== "string" || typeof input.confirm !== "boolean") throw new Error("Invalid import request");
    if (new TextEncoder().encode(input.text).length > 2 * 1024 * 1024) throw new Error("The CSV must be smaller than 2 MB.");
    return input;
  })
  .handler(async ({ data, context }) => {
    const db = context.supabase;
    const rolesResult = await db.from("user_roles").select("role,department_id,semester_id").eq("user_id", context.userId);
    if (rolesResult.error) throw new Error("Could not check administrator access.");
    const roles = rolesResult.data ?? [];
    if (!roles.length) throw new Error("Only authorized administrators can import records.");
    const [d, p, s, c, t] = await Promise.all([
      db.from("departments").select("id,code,name"), db.from("programs").select("id,department_id,name,code"),
      db.from("semesters").select("id,program_id,label"), db.from("courses").select("department_id,program_id,semester_id,code"),
      db.from("teachers").select("email"),
    ]);
    if (d.error || p.error || s.error || c.error || t.error) throw new Error("Could not load the academic directory. Please try again.");
    const programs = p.data ?? [];
    const semesters = s.data ?? [];
    const departments = (d.data ?? []).filter((x) => data.kind === "teachers" ? managesDepartment(roles, x.id) :
      managesDepartment(roles, x.id) || roles.some((r) => r.role === "dept_admin" && r.department_id === x.id));
    const rows = data.kind === "courses"
      ? validateCourseImport(data.text, departments, programs, semesters.filter((x) => managesSemester(roles, x, programs)), c.data ?? [])
      : validateTeacherImport(data.text, departments, (t.data ?? []).flatMap((x) => x.email ? [x.email] : []));
    const valid = rows.filter((r) => r.status === "valid");
    const skipped = rows.filter((r) => r.status === "duplicate").length;
    const invalid = rows.filter((r) => r.status === "error").length;
    if (!data.confirm || valid.length === 0) return { rows, summary: data.confirm ? { successful: 0, skipped, failed: invalid, message: "No valid new records to import." } : null };
    // One Data API INSERT is a single transaction. Any constraint/RLS failure rolls back the entire valid batch.
    const result = data.kind === "courses"
      ? await db.from("courses").insert(valid.flatMap((r) => "code" in r && r.insert ? [r.insert] : [])).select("id")
      : await db.from("teachers").insert(valid.flatMap((r) => "name" in r && r.insert ? [r.insert] : [])).select("id");
    if (result.error) {
      const message = result.error.code === "23505" ? "A duplicate was added while you were reviewing. No new rows were saved; preview again."
        : "The batch could not be saved. No new rows were saved; check your permissions and preview again.";
      return { rows: rows.map((r) => r.status === "valid" ? { ...r, status: "error" as const, errors: [message] } : r), summary: { successful: 0, skipped, failed: invalid + valid.length, message } };
    }
    return { rows, summary: { successful: result.data?.length ?? 0, skipped, failed: invalid, message: "Import complete. Existing records were not changed." } };
  });
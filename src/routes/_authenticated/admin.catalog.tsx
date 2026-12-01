import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useCatalog, useMe, useStructure } from "@/lib/data";
import { managesDepartment, managesSemester } from "@/lib/catalog-scope";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CourseManager } from "@/components/CourseManager";
import { EmptyState } from "@/components/PageHeader";
import { TeacherManager } from "@/components/TeacherManager";

export const Route = createFileRoute("/_authenticated/admin/catalog")({
  staticData: { sitemap: false },
  head: () => ({ meta: [
    { title: "Courses & Teachers — NEUB Smart Routine" },
    { name: "description", content: "Manage NEUB courses, teacher profiles and CSV imports." },
    { property: "og:title", content: "Courses & Teachers — NEUB Smart Routine" },
    { property: "og:description", content: "Manage NEUB courses, teacher profiles and CSV imports." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: Catalog,
});

function Catalog() {
  const { data: me } = useMe();
  const { data: s } = useStructure();
  const roles = me?.roles ?? [];
  const depts = (s?.departments ?? []).filter((d) => managesDepartment(roles, d.id) || roles.some((r) => r.role === "dept_admin" && r.department_id === d.id));
  const [dept, setDept] = useState<string>("");
  const deptId = dept || depts[0]?.id;
  const { data } = useCatalog(deptId);
  if (!deptId) return <EmptyState title="No department available to manage" />;
  const semesters = (s?.semesters ?? []).filter((sem) => managesSemester(roles, sem, s?.programs ?? []));
  const programs = (s?.programs ?? []).filter((p) => semesters.some((sem) => sem.program_id === p.id));

  return (
    <div className="space-y-6">
      <Select value={deptId} onValueChange={setDept}>
        <SelectTrigger className="w-full sm:w-64" aria-label="Department"><SelectValue /></SelectTrigger>
        <SelectContent>{depts.map((d) => <SelectItem key={d.id} value={d.id}>{d.code} — {d.name}</SelectItem>)}</SelectContent>
      </Select>
      <div className="grid gap-6 lg:grid-cols-2">
        <CourseManager key={`courses-${deptId}`} deptId={deptId} programs={programs} semesters={semesters} courses={(data?.courses ?? []).filter((c) => !c.semester_id ? managesDepartment(roles, deptId) : semesters.some((sem) => sem.id === c.semester_id))} />
        <TeacherManager key={`teachers-${deptId}`} deptId={deptId} departments={s?.departments ?? []} manageableDepartments={(s?.departments ?? []).filter((d) => managesDepartment(roles, d.id))} teachers={data?.teachers ?? []} />
      </div>
    </div>
  );
}

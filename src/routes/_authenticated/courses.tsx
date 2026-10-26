import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BookOpen } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useMe, useStructure, usePublishedRoutine } from "@/lib/data";
import { PageHeader, EmptyState } from "@/components/PageHeader";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const Route = createFileRoute("/_authenticated/courses")({
  head: () => ({ meta: [{ title: "Course directory — NEUB Smart Routine" }, { name: "description", content: "Search courses, teachers and rooms." }] }),
  component: Courses,
});

function Courses() {
  const { data: me } = useMe();
  const { data: s } = useStructure();
  const routine = usePublishedRoutine(me?.profile?.section_id);
  const [q, setQ] = useState("");
  const [dept, setDept] = useState<string>("mine");
  const deptId = dept === "mine" ? me?.profile?.department_id ?? null : dept === "all" ? null : dept;

  const { data, isLoading } = useQuery({
    queryKey: ["directory", deptId, q],
    queryFn: async () => {
      let x = supabase.from("courses").select("*, departments(code)").order("code").limit(200);
      if (deptId) x = x.eq("department_id", deptId);
      const t = q.trim().replace(/[%,()]/g, "");
      if (t) x = x.or(`code.ilike.%${t}%,title.ilike.%${t}%`);
      const { data, error } = await x;
      if (error) throw error;
      return data;
    },
  });

  const mine = new Map<string, { teachers: Set<string>; rooms: Set<string> }>();
  for (const i of routine.data?.items ?? []) {
    const m = mine.get(i.course_id) ?? { teachers: new Set(), rooms: new Set() };
    if (i.teacher_name) m.teachers.add(i.teacher_name);
    if (i.room) m.rooms.add(i.room);
    mine.set(i.course_id, m);
  }
  const t = q.trim().toLowerCase();
  const routineMatches = t ? (routine.data?.items ?? []).filter((i) => i.teacher_name?.toLowerCase().includes(t) || i.room.toLowerCase().includes(t)).map((i) => i.course_id) : [];
  const list = (data ?? []).concat(
    routineMatches.length ? [] : [],
  );

  return (
    <div>
      <PageHeader title="Course Directory" subtitle="Search by course code, title, teacher or room." />
      <div className="mb-6 flex flex-wrap gap-3">
        <Input className="max-w-sm" placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search courses" />
        <Select value={dept} onValueChange={setDept}>
          <SelectTrigger className="w-56" aria-label="Department"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="mine">My department</SelectItem>
            <SelectItem value="all">All departments</SelectItem>
            {s?.departments.filter((d) => d.is_active).map((d) => <SelectItem key={d.id} value={d.id}>{d.code} — {d.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      {routineMatches.length > 0 && (
        <p className="mb-4 text-sm text-muted-foreground">In your routine, “{q}” matches: {Array.from(new Set((routine.data?.items ?? []).filter((i) => routineMatches.includes(i.course_id)).map((i) => i.course_code))).join(", ")}</p>
      )}
      {isLoading ? <Skeleton className="h-64" /> : list.length === 0 ? (
        <EmptyState icon={<BookOpen />} title="No courses found" />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((c) => {
            const m = mine.get(c.id);
            return (
              <div key={c.id} className="rounded-xl border bg-card p-4 shadow-card">
                <p className="text-xs font-semibold uppercase tracking-wider text-primary">{c.code} · {(c.departments as { code: string } | null)?.code}</p>
                <p className="mt-1 font-semibold">{c.title}</p>
                {c.credits != null && <p className="text-xs text-muted-foreground">{c.credits} credits</p>}
                {m && <p className="mt-2 text-xs text-muted-foreground">In your routine · {Array.from(m.teachers).join(", ") || "Teacher TBA"} · Room {Array.from(m.rooms).join(", ")}</p>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

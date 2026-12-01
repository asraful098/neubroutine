import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { COURSE_TYPES, validateCourseForm, type CourseForm } from "@/lib/course-form";
import { CatalogCsvImport } from "./CatalogCsvImport";

type Program = { id: string; department_id: string; name: string; code: string | null };
type Semester = { id: string; program_id: string; label: string };
type Course = {
  id: string; code: string; title: string; credits: number | null;
  program_id: string | null; semester_id: string | null; course_type: string;
};

const empty: CourseForm = { programId: "", semesterId: "", code: "", title: "", credits: "", type: "theory" };

export function CourseManager({ deptId, programs, semesters, courses }: {
  deptId: string; programs: Program[]; semesters: Semester[]; courses: Course[];
}) {
  const qc = useQueryClient();
  const [f, setF] = useState<CourseForm>(empty);
  const [editId, setEditId] = useState<string | null>(null);
  const [fp, setFp] = useState("all");
  const [fs, setFs] = useState("all");
  const deptPrograms = programs.filter((p) => p.department_id === deptId);
  const semOf = (pid: string) => semesters.filter((s) => s.program_id === pid);
  const pName = (id: string | null) => deptPrograms.find((p) => p.id === id)?.code || deptPrograms.find((p) => p.id === id)?.name;
  const sName = (id: string | null) => semesters.find((s) => s.id === id)?.label;

  const shown = useMemo(() => courses.filter((c) =>
    (fp === "all" || c.program_id === fp) && (fs === "all" || c.semester_id === fs)), [courses, fp, fs]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = validateCourseForm(f);
    if (!v.ok) return toast.error(v.error);
    const row = { department_id: deptId, program_id: f.programId, semester_id: f.semesterId, code: v.code, title: f.title.trim(), credits: v.credits, course_type: f.type };
    const { error } = editId
      ? await supabase.from("courses").update(row).eq("id", editId)
      : await supabase.from("courses").insert(row);
    if (error) return toast.error(error.message.includes("duplicate") ? "This course code already exists for that program and semester" : error.message);
    toast.success(editId ? "Course updated" : "Course added");
    setF({ ...empty, programId: f.programId, semesterId: f.semesterId });
    setEditId(null);
    qc.invalidateQueries({ queryKey: ["catalog"] });
  };

  return (
    <section className="rounded-xl border bg-card p-6 shadow-card">
      <h2 className="font-semibold">{editId ? "Edit course" : "Add course"}</h2>
      <div className="mt-3"><CatalogCsvImport kind="courses" /></div>
      {deptPrograms.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">Add a program and semester to this department first.</p>
      ) : (
        <form className="mt-3 grid gap-3 sm:grid-cols-2" onSubmit={submit}>
          <div className="space-y-1">
            <Label>Program</Label>
            <Select value={f.programId} onValueChange={(v) => setF({ ...f, programId: v, semesterId: "" })}>
              <SelectTrigger aria-label="Program"><SelectValue placeholder="Select program" /></SelectTrigger>
              <SelectContent>{deptPrograms.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Semester</Label>
            <Select value={f.semesterId} onValueChange={(v) => setF({ ...f, semesterId: v })} disabled={!f.programId}>
              <SelectTrigger aria-label="Semester"><SelectValue placeholder={f.programId ? "Select semester" : "Pick a program first"} /></SelectTrigger>
              <SelectContent>{semOf(f.programId).map((s) => <SelectItem key={s.id} value={s.id}>{s.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1"><Label>Course code</Label><Input maxLength={20} placeholder="CSE 1101" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} /></div>
          <div className="space-y-1"><Label>Course title</Label><Input maxLength={150} placeholder="Structured Programming" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></div>
          <div className="space-y-1"><Label>Credit hours</Label><Input type="number" step="0.25" min="0" max="12" value={f.credits} onChange={(e) => setF({ ...f, credits: e.target.value })} /></div>
          <div className="space-y-1">
            <Label>Course type</Label>
            <Select value={f.type} onValueChange={(v) => setF({ ...f, type: v as CourseForm["type"] })}>
              <SelectTrigger aria-label="Course type"><SelectValue /></SelectTrigger>
              <SelectContent>{COURSE_TYPES.map((t) => <SelectItem key={t} value={t} className="capitalize">{t}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="flex gap-2 sm:col-span-2">
            <Button type="submit"><Plus className="mr-1 h-4 w-4" />{editId ? "Save changes" : "Add course"}</Button>
            {editId && <Button type="button" variant="ghost" onClick={() => { setEditId(null); setF(empty); }}><X className="mr-1 h-4 w-4" />Cancel</Button>}
          </div>
        </form>
      )}

      <div className="mt-6 flex flex-wrap gap-2">
        <Select value={fp} onValueChange={(v) => { setFp(v); setFs("all"); }}>
          <SelectTrigger className="w-44" aria-label="Filter by program"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">All programs</SelectItem>{deptPrograms.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
        </Select>
        <Select value={fs} onValueChange={setFs} disabled={fp === "all"}>
          <SelectTrigger className="w-40" aria-label="Filter by semester"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">All semesters</SelectItem>{semOf(fp).map((s) => <SelectItem key={s.id} value={s.id}>{s.label}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <ul className="mt-3 divide-y">
        {shown.map((x) => (
          <li key={x.id} className="flex items-center justify-between gap-2 py-2 text-sm">
            <span className="min-w-0">
              <span className="font-semibold">{x.code}</span> · {x.title}
              <span className="block text-xs text-muted-foreground capitalize">
                {[pName(x.program_id) ?? "No program", sName(x.semester_id) ?? "No semester", x.course_type, x.credits != null ? `${x.credits} cr` : null].filter(Boolean).join(" · ")}
              </span>
            </span>
            <span className="flex shrink-0">
              <Button variant="ghost" size="icon" aria-label="Edit course" onClick={() => {
                setEditId(x.id);
                setF({ programId: x.program_id ?? "", semesterId: x.semester_id ?? "", code: x.code, title: x.title, credits: x.credits?.toString() ?? "", type: (x.course_type as CourseForm["type"]) });
              }}><Pencil className="h-4 w-4" /></Button>
              <Button variant="ghost" size="icon" aria-label="Delete course" onClick={async () => {
                if (!confirm(`Delete ${x.code}?`)) return;
                const { error } = await supabase.from("courses").delete().eq("id", x.id);
                if (error) toast.error(error.message.includes("foreign") ? "This course is used in a routine. Remove those classes first." : error.message);
                else { toast.success("Deleted"); qc.invalidateQueries({ queryKey: ["catalog"] }); }
              }}><Trash2 className="h-4 w-4" /></Button>
            </span>
          </li>
        ))}
        {shown.length === 0 && <li className="py-4 text-sm text-muted-foreground">No courses match.</li>}
      </ul>
    </section>
  );
}

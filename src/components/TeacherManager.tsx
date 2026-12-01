import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Department, Teacher } from "@/lib/data";
import { DESIGNATIONS, normalizeDesignation, validateTeacherImport } from "@/lib/catalog-import";
import { toCsv } from "@/lib/csv";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CatalogCsvImport } from "./CatalogCsvImport";

const empty = { name: "", email: "", initials: "", designation: "Lecturer", custom: "", phone: "", department: "" };
export function TeacherManager({ deptId, teachers, departments, manageableDepartments }: { deptId: string; teachers: Teacher[]; departments: Department[]; manageableDepartments: Department[] }) {
  const [form, setForm] = useState(empty);
  const [editId, setEditId] = useState<string | null>(null);
  const [designationFilter, setDesignationFilter] = useState("all");
  const [saving, setSaving] = useState(false);
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: ["catalog"] });
  const canWrite = manageableDepartments.length > 0;
  const designation = form.designation === "Other" ? form.custom.trim() || "Other" : form.designation;
  const departmentId = form.department || deptId;
  const options = [...new Set([...DESIGNATIONS, ...teachers.flatMap((t) => t.designation ? [t.designation] : [])])];
  return <section className="rounded-xl border bg-card p-6 shadow-card">
    <h2 className="font-semibold">{editId ? "Edit teacher" : "Teachers"}</h2>
    {canWrite && <>
      <div className="mt-3"><CatalogCsvImport kind="teachers" /></div>
      <form className="mt-4 grid gap-3 sm:grid-cols-2" onSubmit={async (e) => {
        e.preventDefault();
        const dept = manageableDepartments.find((d) => d.id === departmentId);
        if (!dept) return toast.error("Select a department you can manage");
        const csv = toCsv([["teacher_name", "email", "department", "designation", "phone"], [form.name, form.email, dept.code, designation, form.phone]]);
        const [row] = validateTeacherImport(csv, manageableDepartments, teachers.filter((t) => t.id !== editId).flatMap((t) => t.email ? [t.email] : []));
        if (!row?.insert || row.status !== "valid") return toast.error(row?.errors.join("; ") || "Check the teacher details");
        setSaving(true);
        try {
          const data = { ...row.insert, initials: form.initials.trim() || null };
          const result = editId ? await supabase.from("teachers").update(data).eq("id", editId).select("id") : await supabase.from("teachers").insert(data).select("id");
          if (result.error) throw new Error(result.error.code === "23505" ? "A teacher with this email already exists" : "Teacher could not be saved. Check your permissions.");
          if (!result.data?.length) throw new Error("Teacher could not be saved. Check your permissions.");
          toast.success(editId ? "Teacher updated" : "Teacher added"); setEditId(null); setForm(empty); await refresh();
        } catch (error) { toast.error(error instanceof Error ? error.message : "Could not save teacher"); }
        finally { setSaving(false); }
      }}>
        <div><Label htmlFor="teacher-name">Full name</Label><Input id="teacher-name" required maxLength={120} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
        <div><Label htmlFor="teacher-email">Email address</Label><Input id="teacher-email" required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
        <div><Label>Department</Label><Select value={departmentId} onValueChange={(v) => setForm({ ...form, department: v })}><SelectTrigger aria-label="Teacher department"><SelectValue placeholder="Select department" /></SelectTrigger><SelectContent>{manageableDepartments.map((d) => <SelectItem key={d.id} value={d.id}>{d.code} — {d.name}</SelectItem>)}</SelectContent></Select></div>
        <div><Label>Designation</Label><Select value={form.designation} onValueChange={(v) => setForm({ ...form, designation: v })}><SelectTrigger aria-label="Teacher designation"><SelectValue /></SelectTrigger><SelectContent>{DESIGNATIONS.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent></Select></div>
        {form.designation === "Other" && <div className="sm:col-span-2"><Label htmlFor="teacher-custom">Custom designation (optional)</Label><Input id="teacher-custom" maxLength={60} value={form.custom} onChange={(e) => setForm({ ...form, custom: e.target.value })} /></div>}
        <div><Label htmlFor="teacher-phone">Phone number (optional)</Label><Input id="teacher-phone" type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
        <div><Label htmlFor="teacher-initials">Initials (optional)</Label><Input id="teacher-initials" value={form.initials} onChange={(e) => setForm({ ...form, initials: e.target.value })} /></div>
        <div className="flex gap-2 sm:col-span-2"><Button disabled={saving}><Plus className="mr-2 h-4 w-4" />{saving ? "Saving…" : editId ? "Save teacher" : "Add teacher"}</Button>{editId && <Button type="button" variant="ghost" onClick={() => { setEditId(null); setForm(empty); }}><X className="mr-2 h-4 w-4" />Cancel</Button>}</div>
      </form>
    </>}
    <div className="mt-6"><Select value={designationFilter} onValueChange={setDesignationFilter}><SelectTrigger aria-label="Filter teachers by designation"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All designations</SelectItem>{options.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent></Select></div>
    <ul className="mt-3 divide-y">{teachers.filter((t) => designationFilter === "all" || t.designation === designationFilter).map((t) => {
      const editable = !!t.department_id && manageableDepartments.some((d) => d.id === t.department_id);
      return <li key={t.id} className="flex items-start justify-between gap-2 py-3 text-sm"><div className="min-w-0 break-words"><p className="font-semibold">{t.name}{t.initials ? ` · ${t.initials}` : ""}</p><p className="text-xs text-muted-foreground">{[t.designation || "Designation not set", departments.find((d) => d.id === t.department_id)?.name || "Department not set"].join(" · ")}</p><p className="break-all text-xs text-muted-foreground">{[t.email, t.phone].filter(Boolean).join(" · ")}</p></div>{editable && <div className="flex shrink-0">
        <Button variant="ghost" size="icon" aria-label="Edit teacher" onClick={() => { setEditId(t.id); const standard = DESIGNATIONS.find((d) => d === t.designation); setForm({ name: t.name, email: t.email ?? "", initials: t.initials ?? "", phone: t.phone ?? "", department: t.department_id ?? "", designation: standard || "Other", custom: standard ? "" : t.designation ?? "" }); }}><Pencil className="h-4 w-4" /></Button>
        <Button variant="ghost" size="icon" aria-label="Delete teacher" onClick={async () => { if (!confirm(`Delete ${t.name}?`)) return; const { error } = await supabase.from("teachers").delete().eq("id", t.id); if (error) toast.error(error.code === "23503" ? "This teacher is used in a routine. Remove the assignment first." : "Could not delete teacher"); else { toast.success("Teacher deleted"); await refresh(); } }}><Trash2 className="h-4 w-4" /></Button>
      </div>}</li>;
    })}</ul>
  </section>;
}
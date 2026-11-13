import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useMe, useStructure, useCatalog, canManageDept, groupLabel } from "@/lib/data";
import {
  UPDATE_TYPES, updateTypeLabel, updateTypeStyle, useAdminClassUpdates,
  type ClassUpdate, type UpdateType,
} from "@/lib/class-updates";
import { AcademicPicker, emptyAcademic, type AcademicValue } from "@/components/AcademicPicker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { logAction } from "@/lib/data";

export const Route = createFileRoute("/_authenticated/admin/updates")({
  staticData: { sitemap: false },
  head: () => ({ meta: [{ title: "Class Updates — NEUB Smart Routine" }, { name: "description", content: "Create and manage class updates." }] }),
  component: AdminUpdates,
});

type FormState = {
  target: AcademicValue;
  courseId: string;
  classDate: string;
  type: UpdateType;
  title: string;
  description: string;
  origStart: string;
  origEnd: string;
  origRoom: string;
  newStart: string;
  newEnd: string;
  newRoom: string;
  publishAt: string;
  expiresAt: string;
};

const blankForm: FormState = {
  target: emptyAcademic,
  courseId: "",
  classDate: "",
  type: "class_test",
  title: "",
  description: "",
  origStart: "",
  origEnd: "",
  origRoom: "",
  newStart: "",
  newEnd: "",
  newRoom: "",
  publishAt: "",
  expiresAt: "",
};

function toPayload(f: FormState) {
  return {
    course_id: f.courseId,
    department_id: f.target.department_id!,
    program_id: f.target.program_id,
    semester_id: f.target.semester_id,
    section_id: f.target.section_id,
    class_date: f.classDate,
    update_type: f.type,
    title: f.title.trim(),
    description: f.description.trim() || null,
    original_start_time: f.origStart || null,
    original_end_time: f.origEnd || null,
    original_room: f.origRoom.trim() || null,
    new_start_time: f.newStart || null,
    new_end_time: f.newEnd || null,
    new_room: f.newRoom.trim() || null,
    publish_at: f.publishAt ? new Date(f.publishAt).toISOString() : new Date().toISOString(),
    expires_at: f.expiresAt ? new Date(f.expiresAt).toISOString() : null,
  };
}

function toLocalInput(iso: string) {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function AdminUpdates() {
  const { data: me } = useMe();
  const { data: s } = useStructure();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ClassUpdate | null>(null);
  const [form, setForm] = useState<FormState>(blankForm);
  const list = useAdminClassUpdates(!!me?.isAdmin);
  const catalog = useCatalog(form.target.department_id);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm((f) => ({ ...f, [k]: v }));

  const courses = useMemo(() => {
    const all = catalog.data?.courses ?? [];
    return form.target.semester_id ? all.filter((c) => c.semester_id === form.target.semester_id || !c.semester_id) : all;
  }, [catalog.data, form.target.semester_id]);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["admin-class-updates"] });
    qc.invalidateQueries({ queryKey: ["class-updates"] });
  };

  function startCreate() {
    setEditing(null);
    setForm(blankForm);
    setOpen(true);
  }

  function startEdit(u: ClassUpdate) {
    setEditing(u);
    setForm({
      target: { department_id: u.department_id, program_id: u.program_id, semester_id: u.semester_id, section_id: u.section_id },
      courseId: u.course_id,
      classDate: u.class_date,
      type: u.update_type as UpdateType,
      title: u.title,
      description: u.description ?? "",
      origStart: u.original_start_time?.slice(0, 5) ?? "",
      origEnd: u.original_end_time?.slice(0, 5) ?? "",
      origRoom: u.original_room ?? "",
      newStart: u.new_start_time?.slice(0, 5) ?? "",
      newEnd: u.new_end_time?.slice(0, 5) ?? "",
      newRoom: u.new_room ?? "",
      publishAt: "",
      expiresAt: u.expires_at ? toLocalInput(u.expires_at) : "",
    });
    setOpen(true);
  }

  async function save() {
    if (!form.target.department_id) return toast.error("Choose a department");
    if (!form.courseId) return toast.error("Choose a course");
    if (!form.classDate) return toast.error("Pick the class date");
    if (!form.title.trim()) return toast.error("Title is required");
    const payload = toPayload(form);
    if (editing) {
      const { error } = await supabase.from("class_updates").update(payload).eq("id", editing.id);
      if (error) return toast.error(error.message);
      toast.success("Update saved");
      logAction("update_class_update", "class_update", payload.department_id, { title: payload.title });
    } else {
      const { error } = await supabase.from("class_updates").insert({ ...payload, created_by: me!.user.id });
      if (error) return toast.error(error.message);
      toast.success(payload.publish_at > new Date().toISOString() ? "Update scheduled" : "Update published");
      logAction("create_class_update", "class_update", payload.department_id, { title: payload.title, type: payload.update_type });
    }
    setOpen(false);
    refresh();
  }

  async function remove(id: string) {
    if (!confirm("Delete this class update?")) return;
    const { error } = await supabase.from("class_updates").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Update deleted");
    refresh();
  }

  async function toggleResolved(u: ClassUpdate) {
    const next = u.status === "resolved" ? "active" : "resolved";
    const { error } = await supabase.from("class_updates").update({ status: next }).eq("id", u.id);
    if (error) return toast.error(error.message);
    refresh();
  }

  const courseName = (id: string) => {
    const c = catalog.data?.courses.find((x) => x.id === id);
    return c ? `${c.code} — ${c.title}` : null;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">Class tests, cancellations, time and room changes for specific class dates.</p>
        <Button onClick={startCreate}><Plus className="mr-1.5 h-4 w-4" /> Add Class Update</Button>
      </div>

      {open && (
        <section className="space-y-4 rounded-xl border bg-card p-6 shadow-card">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">{editing ? "Edit class update" : "New class update"}</h2>
            <Button variant="ghost" size="icon" aria-label="Close" onClick={() => setOpen(false)}><X className="h-4 w-4" /></Button>
          </div>
          <AcademicPicker
            value={form.target}
            onChange={(v) => setForm((f) => ({ ...f, target: v, courseId: "" }))}
            departmentFilter={(id) => canManageDept(me, id)}
          />
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label>Course</Label>
              <Select value={form.courseId} onValueChange={(v) => set("courseId", v)} disabled={!form.target.department_id}>
                <SelectTrigger aria-label="Course"><SelectValue placeholder="Select course" /></SelectTrigger>
                <SelectContent>
                  {courses.map((c) => <SelectItem key={c.id} value={c.id}>{c.code} — {c.title}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Class date</Label>
              <Input type="date" value={form.classDate} onChange={(e) => set("classDate", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Update type</Label>
              <Select value={form.type} onValueChange={(v) => set("type", v as UpdateType)}>
                <SelectTrigger aria-label="Update type"><SelectValue /></SelectTrigger>
                <SelectContent>{UPDATE_TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5"><Label>Title</Label><Input value={form.title} onChange={(e) => set("title", e.target.value)} maxLength={150} /></div>
            <div className="space-y-1.5"><Label>Publish at (optional — leave empty to publish now)</Label><Input type="datetime-local" value={form.publishAt} onChange={(e) => set("publishAt", e.target.value)} /></div>
          </div>
          <div className="space-y-1.5"><Label>Description / instructions</Label><Textarea value={form.description} onChange={(e) => set("description", e.target.value)} maxLength={2000} /></div>
          {(form.type === "time_changed" || form.type === "room_changed" || form.type === "cancelled") && (
            <div className="grid gap-3 rounded-lg border border-dashed p-4 sm:grid-cols-3">
              <div className="space-y-1.5"><Label>Original start</Label><Input type="time" value={form.origStart} onChange={(e) => set("origStart", e.target.value)} /></div>
              <div className="space-y-1.5"><Label>Original end</Label><Input type="time" value={form.origEnd} onChange={(e) => set("origEnd", e.target.value)} /></div>
              <div className="space-y-1.5"><Label>Original room</Label><Input value={form.origRoom} onChange={(e) => set("origRoom", e.target.value)} /></div>
            </div>
          )}
          {(form.type === "time_changed" || form.type === "room_changed" || form.type === "extra_class") && (
            <div className="grid gap-3 rounded-lg border border-dashed p-4 sm:grid-cols-3">
              <div className="space-y-1.5"><Label>New start</Label><Input type="time" value={form.newStart} onChange={(e) => set("newStart", e.target.value)} /></div>
              <div className="space-y-1.5"><Label>New end</Label><Input type="time" value={form.newEnd} onChange={(e) => set("newEnd", e.target.value)} /></div>
              <div className="space-y-1.5"><Label>New room</Label><Input value={form.newRoom} onChange={(e) => set("newRoom", e.target.value)} /></div>
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5"><Label>Expires (optional)</Label><Input type="datetime-local" value={form.expiresAt} onChange={(e) => set("expiresAt", e.target.value)} /></div>
          </div>
          <div className="flex gap-2">
            <Button onClick={save}>{editing ? "Save changes" : "Publish update"}</Button>
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          </div>
        </section>
      )}

      <ul className="space-y-2">
        {list.data?.map((u) => {
          const g = u.section_id ? groupLabel(s, u.section_id) : null;
          const scheduled = u.publish_at > new Date().toISOString();
          return (
            <li key={u.id} className="rounded-xl border bg-card p-4">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <Badge className={`border-0 ${updateTypeStyle[u.update_type as UpdateType] ?? "bg-muted"}`}>{updateTypeLabel(u.update_type)}</Badge>
                <span className="text-muted-foreground">
                  {g ? `${g.dept?.code} · ${g.sem?.label} · Sec ${g.sec?.name}` : s?.departments.find((d) => d.id === u.department_id)?.code}
                </span>
                <span className="text-muted-foreground">· {u.class_date}</span>
                {u.status === "resolved" && <Badge variant="outline">Resolved</Badge>}
                {scheduled && <Badge variant="outline">Scheduled</Badge>}
              </div>
              <div className="mt-1 flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">{u.title}</p>
                  {u.description && <p className="text-sm text-muted-foreground">{u.description}</p>}
                  {(u.new_start_time || u.new_room) && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      {u.original_start_time && `Was ${u.original_start_time.slice(0, 5)}${u.original_end_time ? `–${u.original_end_time.slice(0, 5)}` : ""}${u.original_room ? ` · ${u.original_room}` : ""} → `}
                      {u.new_start_time && `Now ${u.new_start_time.slice(0, 5)}${u.new_end_time ? `–${u.new_end_time.slice(0, 5)}` : ""}`}
                      {u.new_room && ` · Room ${u.new_room}`}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Button variant="ghost" size="sm" onClick={() => toggleResolved(u)}>{u.status === "resolved" ? "Reopen" : "Resolve"}</Button>
                  <Button variant="ghost" size="icon" aria-label="Edit" onClick={() => startEdit(u)}><Pencil className="h-4 w-4" /></Button>
                  <Button variant="ghost" size="icon" aria-label="Delete" className="text-destructive" onClick={() => remove(u.id)}><Trash2 className="h-4 w-4" /></Button>
                </div>
              </div>
            </li>
          );
        })}
        {list.data?.length === 0 && <p className="text-sm text-muted-foreground">No class updates yet.</p>}
      </ul>
    </div>
  );
}

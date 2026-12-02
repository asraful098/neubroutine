import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertTriangle, Download, History, Pencil, Trash2, Upload, Send, Ban } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useCatalog, useMe, useStructure, canManageDept, groupLabel, type ClassSession, type SnapshotItem } from "@/lib/data";
import { DAY_NAMES, formatTime, rangesOverlap, toMinutes } from "@/lib/time";
import { parseCsv, toCsv, validateRoutineRows, ROUTINE_CSV_FIELDS, type RoutineField, type ValidatedRow } from "@/lib/csv";
import { AcademicPicker, emptyAcademic, type AcademicValue } from "@/components/AcademicPicker";
import { EmptyState } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const Route = createFileRoute("/_authenticated/admin/routine")({
  staticData: { sitemap: false },
  component: RoutineEditor,
});

type Form = { id?: string; day: string; start: string; end: string; course: string; teacher: string; room: string; notes: string };
const blank: Form = { day: "0", start: "", end: "", course: "", teacher: "", room: "", notes: "" };

function RoutineEditor() {
  const { data: me } = useMe();
  const { data: s } = useStructure();
  const qc = useQueryClient();
  const [g, setG] = useState<AcademicValue>(emptyAcademic);
  const sectionId = g.section_id;
  const { data: cat } = useCatalog(g.department_id);
  const [form, setForm] = useState<Form>(blank);
  const [publishOpen, setPublishOpen] = useState(false);
  const [summary, setSummary] = useState("");
  const [importOpen, setImportOpen] = useState(false);

  const sessions = useQuery({
    queryKey: ["sessions", sectionId],
    enabled: !!sectionId,
    queryFn: async () => (await supabase.from("class_sessions").select("*").eq("section_id", sectionId!).order("day_of_week").order("start_time")).data ?? [],
  });
  const versions = useQuery({
    queryKey: ["versions", sectionId],
    enabled: !!sectionId,
    queryFn: async () => (await supabase.from("routine_versions").select("id,version_no,summary,published_at,restored_from,snapshot").eq("section_id", sectionId!).order("version_no", { ascending: false })).data ?? [],
  });
  // Department-wide sessions for room/teacher conflict checks
  const deptSessions = useQuery({
    queryKey: ["dept-sessions", g.department_id],
    enabled: !!g.department_id,
    queryFn: async () => (await supabase.from("class_sessions").select("*")).data ?? [],
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["sessions", sectionId] });
    qc.invalidateQueries({ queryKey: ["dept-sessions"] });
    qc.invalidateQueries({ queryKey: ["versions", sectionId] });
  };

  const courseOf = (id: string) => cat?.courses.find((c) => c.id === id);
  const teacherOf = (id: string | null) => cat?.teachers.find((t) => t.id === id);
  const label = groupLabel(s, sectionId);
  const days = label?.dept?.teaching_days ?? [0, 1, 2, 3, 4];

  const warnings = useMemo(() => {
    const w: string[] = [];
    if (!form.start || !form.end) return w;
    if (toMinutes(form.end) <= toMinutes(form.start)) w.push("End time must be after start time.");
    if (!form.room.trim()) w.push("Room is missing.");
    const d = Number(form.day);
    for (const x of deptSessions.data ?? []) {
      if (x.id === form.id || x.day_of_week !== d) continue;
      if (!rangesOverlap(form.start, form.end, x.start_time.slice(0, 5), x.end_time.slice(0, 5))) continue;
      const where = groupLabel(s, x.section_id);
      const tag = `${courseOf(x.course_id)?.code ?? "a class"} (${where?.sem?.label ?? ""} Sec ${where?.sec?.name ?? ""})`;
      if (x.section_id === sectionId) w.push(`Overlaps with ${tag} in this section.`);
      if (form.room.trim() && x.room.trim().toLowerCase() === form.room.trim().toLowerCase()) w.push(`Room ${x.room} is also used by ${tag}.`);
      if (form.teacher && x.teacher_id === form.teacher) w.push(`Teacher is also teaching ${tag}.`);
    }
    return Array.from(new Set(w));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form, deptSessions.data, sectionId]);

  async function save() {
    if (!sectionId) return;
    if (!form.course || !form.start || !form.end) return toast.error("Course, start and end time are required");
    if (toMinutes(form.end) <= toMinutes(form.start)) return toast.error("End time must be after start time");
    if (warnings.length && !confirm(`Please review:\n\n${warnings.join("\n")}\n\nSave anyway?`)) return;
    const row = {
      section_id: sectionId, day_of_week: Number(form.day), course_id: form.course, teacher_id: form.teacher || null,
      room: form.room.trim(), start_time: form.start, end_time: form.end, notes: form.notes.trim() || null,
    };
    const { error } = form.id
      ? await supabase.from("class_sessions").update(row).eq("id", form.id)
      : await supabase.from("class_sessions").insert(row);
    if (error) return toast.error(error.message);
    toast.success(form.id ? "Class updated (draft)" : "Class added to draft");
    setForm({ ...blank, day: form.day });
    refresh();
  }

  async function publish() {
    const { error } = await supabase.rpc("publish_routine", { _section: sectionId!, _summary: summary.trim() || "Routine updated" });
    if (error) return toast.error(error.message);
    toast.success("Routine published — students see it now");
    setPublishOpen(false); setSummary("");
    refresh();
  }

  function exportCsv() {
    const rows = (sessions.data ?? []).map((x) => [DAY_NAMES[x.day_of_week], x.start_time.slice(0, 5), x.end_time.slice(0, 5), courseOf(x.course_id)?.code, teacherOf(x.teacher_id)?.name, x.room, x.notes]);
    const blob = new Blob([toCsv([[...ROUTINE_CSV_FIELDS], ...rows])], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `routine-${label?.dept?.code}-${label?.sem?.label}-${label?.sec?.name}.csv`.replace(/\s+/g, "_");
    a.click();
  }

  const lastPublished = versions.data?.[0];
  const draft = sessions.data ?? [];
  const isDirty = useMemo(() => {
    if (!lastPublished) return draft.length > 0;
    const snap = (lastPublished.snapshot as unknown as SnapshotItem[]) ?? [];
    const key = (d: number, st: string, c: string, r: string, t: string | null, n: string | null, stt: string) => [d, st, c, r, t ?? "", n ?? "", stt].join("|");
    const a = draft.map((x) => key(x.day_of_week, x.start_time.slice(0, 5), x.course_id, x.room, x.teacher_id, x.notes, x.status)).sort().join();
    const b = snap.map((x) => key(x.day_of_week, x.start_time, x.course_id, x.room, x.teacher_id, x.notes, x.status)).sort().join();
    return a !== b;
  }, [draft, lastPublished]);

  return (
    <div className="space-y-6">
      <section className="rounded-xl border bg-card p-6 shadow-card">
        <p className="mb-3 text-sm font-semibold">Academic group</p>
        <AcademicPicker value={g} onChange={setG} activeOnly={false} departmentFilter={(id) => canManageDept(me, id)} />
      </section>

      {!sectionId ? <EmptyState title="Select a section to edit its routine" /> : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm">
              {isDirty ? <Badge className="border-0 bg-warning text-warning-foreground">Unpublished changes</Badge> : <Badge variant="secondary">Up to date</Badge>}
              <span className="ml-2 text-muted-foreground">{lastPublished ? `Live: v${lastPublished.version_no} · ${new Date(lastPublished.published_at).toLocaleString()}` : "Never published"}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => setImportOpen(true)}><Upload className="mr-1 h-4 w-4" />Import CSV</Button>
              <Button variant="outline" size="sm" onClick={exportCsv} disabled={!draft.length}><Download className="mr-1 h-4 w-4" />Export CSV</Button>
              <Button size="sm" onClick={() => setPublishOpen(true)}><Send className="mr-1 h-4 w-4" />Preview & publish</Button>
            </div>
          </div>

          <section className="rounded-xl border bg-card p-6 shadow-card">
            <h2 className="font-semibold">{form.id ? "Edit class" : "Add class"}</h2>
            {!cat?.courses.length && <p className="mt-2 text-sm text-destructive">Add courses for this department first (Courses & Teachers tab).</p>}
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Day"><Select value={form.day} onValueChange={(v) => setForm({ ...form, day: v })}><SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{DAY_NAMES.map((d, i) => <SelectItem key={d} value={String(i)}>{d}{!days.includes(i) && " (non-teaching)"}</SelectItem>)}</SelectContent></Select></Field>
              <Field label="Start"><Input type="time" value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} /></Field>
              <Field label="End"><Input type="time" value={form.end} onChange={(e) => setForm({ ...form, end: e.target.value })} /></Field>
              <Field label="Room"><Input value={form.room} onChange={(e) => setForm({ ...form, room: e.target.value })} /></Field>
              <Field label="Course"><Select value={form.course} onValueChange={(v) => setForm({ ...form, course: v })}><SelectTrigger><SelectValue placeholder="Choose course" /></SelectTrigger>
                <SelectContent>{cat?.courses.map((c) => <SelectItem key={c.id} value={c.id}>{c.code} — {c.title}</SelectItem>)}</SelectContent></Select></Field>
              <Field label="Teacher"><Select value={form.teacher || "none"} onValueChange={(v) => setForm({ ...form, teacher: v === "none" ? "" : v })}><SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="none">TBA</SelectItem>{cat?.teachers.map((t) => <SelectItem key={t.id} value={t.id}>{[t.name + (t.initials ? ` (${t.initials})` : ""), t.designation, s?.departments.find((d) => d.id === t.department_id)?.name].filter(Boolean).join(" · ")}</SelectItem>)}</SelectContent></Select></Field>
              <div className="sm:col-span-2"><Field label="Notes (optional)"><Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field></div>
            </div>
            {warnings.length > 0 && (
              <ul className="mt-4 space-y-1 rounded-lg bg-warning/20 p-3 text-sm">
                {warnings.map((w) => <li key={w} className="flex gap-2"><AlertTriangle className="h-4 w-4 shrink-0" />{w}</li>)}
              </ul>
            )}
            <div className="mt-4 flex gap-2">
              <Button onClick={save}>{form.id ? "Save changes" : "Add to draft"}</Button>
              {form.id && <Button variant="ghost" onClick={() => setForm(blank)}>Cancel</Button>}
            </div>
          </section>

          <section className="rounded-xl border bg-card shadow-card">
            <h2 className="p-4 font-semibold">Draft routine ({draft.length} classes)</h2>
            {!draft.length ? <p className="px-4 pb-6 text-sm text-muted-foreground">No classes yet.</p> : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted text-left"><tr><th className="p-3">Day</th><th className="p-3">Time</th><th className="p-3">Course</th><th className="p-3">Teacher</th><th className="p-3">Room</th><th className="p-3" /></tr></thead>
                  <tbody>
                    {draft.map((x: ClassSession) => (
                      <tr key={x.id} className={`border-t ${x.status === "cancelled" ? "text-muted-foreground line-through" : ""}`}>
                        <td className="p-3">{DAY_NAMES[x.day_of_week].slice(0, 3)}</td>
                        <td className="whitespace-nowrap p-3 tabular-nums">{formatTime(x.start_time.slice(0, 5))}–{formatTime(x.end_time.slice(0, 5))}</td>
                        <td className="p-3 font-medium">{courseOf(x.course_id)?.code}</td>
                        <td className="p-3">{teacherOf(x.teacher_id)?.name ?? "TBA"}<span className="block text-xs text-muted-foreground">{[teacherOf(x.teacher_id)?.designation, s?.departments.find((d) => d.id === teacherOf(x.teacher_id)?.department_id)?.name].filter(Boolean).join(" · ")}</span></td>
                        <td className="p-3">{x.room || <span className="text-destructive">missing</span>}</td>
                        <td className="whitespace-nowrap p-3 text-right">
                          <Button variant="ghost" size="icon" aria-label="Edit" onClick={() => setForm({ id: x.id, day: String(x.day_of_week), start: x.start_time.slice(0, 5), end: x.end_time.slice(0, 5), course: x.course_id, teacher: x.teacher_id ?? "", room: x.room, notes: x.notes ?? "" })}><Pencil className="h-4 w-4" /></Button>
                          <Button variant="ghost" size="icon" aria-label={x.status === "cancelled" ? "Restore class" : "Cancel class"} onClick={async () => {
                            await supabase.from("class_sessions").update({ status: x.status === "cancelled" ? "scheduled" : "cancelled" }).eq("id", x.id); refresh();
                          }}><Ban className="h-4 w-4" /></Button>
                          <Button variant="ghost" size="icon" aria-label="Delete" onClick={async () => {
                            if (!confirm("Remove this class from the draft?")) return;
                            await supabase.from("class_sessions").delete().eq("id", x.id); refresh();
                          }}><Trash2 className="h-4 w-4" /></Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="rounded-xl border bg-card p-6 shadow-card">
            <h2 className="flex items-center gap-2 font-semibold"><History className="h-4 w-4" />Version history</h2>
            {!versions.data?.length ? <p className="mt-2 text-sm text-muted-foreground">No published versions yet.</p> : (
              <ul className="mt-3 divide-y">
                {versions.data.map((v, i) => (
                  <li key={v.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                    <div>
                      <span className="font-semibold">v{v.version_no}</span>{i === 0 && <Badge className="ml-2" variant="secondary">Live</Badge>}
                      <span className="ml-2 text-muted-foreground">{new Date(v.published_at).toLocaleString()} · {(v.snapshot as unknown[]).length} classes</span>
                      <p className="text-muted-foreground">{v.summary}</p>
                    </div>
                    {i > 0 && <Button size="sm" variant="outline" onClick={async () => {
                      if (!confirm(`Restore v${v.version_no}? This replaces the current draft and publishes it as a new version.`)) return;
                      const { error } = await supabase.rpc("restore_routine_version", { _version: v.id });
                      if (error) return toast.error(error.message);
                      toast.success(`Restored v${v.version_no} as a new version`); refresh();
                    }}>Restore</Button>}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      <Dialog open={publishOpen} onOpenChange={setPublishOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>Publish routine</DialogTitle></DialogHeader>
          <div className="space-y-3 text-sm">
            <p>This will publish to students of <strong>{label?.dept?.code} · {label?.prog?.name} · {label?.sem?.label} · Section {label?.sec?.name}</strong> only.</p>
            <div className="max-h-64 overflow-y-auto rounded-lg border">
              {days.map((d) => {
                const list = draft.filter((x) => x.day_of_week === d);
                if (!list.length) return null;
                return (
                  <div key={d} className="border-b p-3 last:border-0">
                    <p className="font-semibold">{DAY_NAMES[d]}</p>
                    {list.map((x) => <p key={x.id} className="text-muted-foreground">{formatTime(x.start_time.slice(0, 5))} {courseOf(x.course_id)?.code} · {x.room}{x.status === "cancelled" && " (cancelled)"}</p>)}
                  </div>
                );
              })}
              {!draft.length && <p className="p-3 text-muted-foreground">The draft is empty — publishing will clear the students' timetable.</p>}
            </div>
            <div className="space-y-1.5"><Label>Summary of changes</Label><Textarea value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="e.g. Room change for CSE 3101 on Sunday" /></div>
          </div>
          <DialogFooter><Button variant="ghost" onClick={() => setPublishOpen(false)}>Cancel</Button><Button onClick={publish}>Confirm & publish</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {importOpen && sectionId && cat && (
        <ImportDialog onClose={() => setImportOpen(false)} sectionId={sectionId} courses={cat.courses} teachers={cat.teachers} onDone={refresh} />
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="space-y-1.5"><Label>{label}</Label>{children}</div>;
}

function ImportDialog({ onClose, sectionId, courses, teachers, onDone }: {
  onClose: () => void; sectionId: string; onDone: () => void;
  courses: { id: string; code: string }[]; teachers: { id: string; name: string; initials: string | null }[];
}) {
  const [rows, setRows] = useState<string[][] | null>(null);
  const [map, setMap] = useState<Record<RoutineField, number>>({ day: -1, start_time: -1, end_time: -1, course_code: -1, teacher: -1, room: -1, notes: -1 });
  const [busy, setBusy] = useState(false);
  const header = rows?.[0] ?? [];
  const validated: ValidatedRow[] = rows ? validateRoutineRows(rows.slice(1), map, courses, teachers) : [];
  const bad = validated.filter((r) => r.errors.length);

  async function onFile(f: File) {
    const r = parseCsv(await f.text());
    if (r.length < 2) return toast.error("The file has no data rows");
    setRows(r);
    const m = { ...map };
    for (const k of ROUTINE_CSV_FIELDS) m[k] = r[0].findIndex((h) => h.trim().toLowerCase().replace(/\s+/g, "_") === k);
    setMap(m);
  }

  async function doImport() {
    if (bad.length) return toast.error("Fix invalid rows before importing");
    setBusy(true);
    const { error } = await supabase.from("class_sessions").insert(validated.map((r) => ({
      section_id: sectionId, day_of_week: r.day!, start_time: r.start!, end_time: r.end!, course_id: r.courseId!, teacher_id: r.teacherId, room: r.room, notes: r.notes || null,
    })));
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success(`${validated.length} classes added to the draft`);
    onDone(); onClose();
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-3xl">
        <DialogHeader><DialogTitle>Import routine from CSV</DialogTitle></DialogHeader>
        <p className="text-sm text-muted-foreground">Columns: {ROUTINE_CSV_FIELDS.join(", ")}. Rows are added to the draft; nothing is published until you publish.</p>
        <Input type="file" accept=".csv,text/csv" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
        {rows && (
          <>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {ROUTINE_CSV_FIELDS.map((f) => (
                <div key={f} className="space-y-1"><Label className="text-xs">{f}</Label>
                  <Select value={String(map[f])} onValueChange={(v) => setMap({ ...map, [f]: Number(v) })}>
                    <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="-1">— none —</SelectItem>{header.map((h, i) => <SelectItem key={i} value={String(i)}>{h || `Column ${i + 1}`}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              ))}
            </div>
            <div className="max-h-64 overflow-auto rounded-lg border text-xs">
              <table className="w-full">
                <thead className="bg-muted"><tr><th className="p-2 text-left">Line</th><th className="p-2 text-left">Class</th><th className="p-2 text-left">Status</th></tr></thead>
                <tbody>
                  {validated.map((r) => (
                    <tr key={r.line} className="border-t">
                      <td className="p-2">{r.line}</td>
                      <td className="p-2">{r.day != null ? DAY_NAMES[r.day].slice(0, 3) : "?"} {r.start}–{r.end} {r.courseCode} · {r.room}</td>
                      <td className={`p-2 ${r.errors.length ? "text-destructive" : "text-success"}`}>{r.errors.length ? r.errors.join("; ") : "OK"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-sm">{validated.length - bad.length} valid · <span className="text-destructive">{bad.length} invalid</span></p>
          </>
        )}
        <DialogFooter><Button variant="ghost" onClick={onClose}>Cancel</Button><Button disabled={!rows || busy || bad.length > 0} onClick={doImport}>Import to draft</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

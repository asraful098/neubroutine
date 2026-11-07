import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, Trash2, ChevronRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useMe, useStructure, canManageDept, logAction, type Department } from "@/lib/data";
import { DAY_SHORT } from "@/lib/time";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { EmptyState } from "@/components/PageHeader";

export const Route = createFileRoute("/_authenticated/admin/structure")({
  staticData: { sitemap: false },
  component: Structure,
});

function useRefresh() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: ["structure"] });
}

function run(p: PromiseLike<{ error: { message: string } | null }>, ok: string, after: () => void) {
  return Promise.resolve(p).then(({ error }) => {
    if (error) toast.error(error.message.includes("duplicate") ? "That name or code already exists" : error.message);
    else { toast.success(ok); after(); }
  });
}

function Structure() {
  const { data: me } = useMe();
  const { data: s } = useStructure();
  const refresh = useRefresh();
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [sel, setSel] = useState<string | null>(null);

  const depts = (s?.departments ?? []).filter((d) => canManageDept(me, d.id));
  const dept = depts.find((d) => d.id === sel) ?? depts[0];

  return (
    <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
      <aside className="space-y-3">
        {me?.isSuper && (
          <form className="space-y-2 rounded-xl border bg-card p-4 shadow-card" onSubmit={(e) => {
            e.preventDefault();
            if (!code.trim() || !name.trim()) return toast.error("Code and name are required");
            run(supabase.from("departments").insert({ code: code.trim().toUpperCase(), name: name.trim() }), "Department added", () => {
              logAction("department_created", "departments", null, { code });
              setCode(""); setName(""); refresh();
            });
          }}>
            <p className="text-sm font-semibold">Add department</p>
            <Input placeholder="Code (e.g. CSE)" value={code} onChange={(e) => setCode(e.target.value)} />
            <Input placeholder="Full name" value={name} onChange={(e) => setName(e.target.value)} />
            <Button size="sm" className="w-full"><Plus className="mr-1 h-4 w-4" />Add</Button>
          </form>
        )}
        <ul className="space-y-1">
          {depts.map((d) => (
            <li key={d.id}>
              <button onClick={() => setSel(d.id)} className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm ${dept?.id === d.id ? "bg-accent font-semibold text-accent-foreground" : "hover:bg-muted"}`}>
                <span>{d.code} <span className="text-muted-foreground">· {d.name}</span>{!d.is_active && " (inactive)"}</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      </aside>
      {dept ? <DeptPanel key={dept.id} dept={dept} isSuper={!!me?.isSuper} /> : <EmptyState title="No departments yet">Add the first department to get started.</EmptyState>}
    </div>
  );
}

function DeptPanel({ dept, isSuper }: { dept: Department; isSuper: boolean }) {
  const { data: s } = useStructure();
  const refresh = useRefresh();
  const [name, setName] = useState(dept.name);
  const [desc, setDesc] = useState(dept.description ?? "");
  const [days, setDays] = useState<number[]>(dept.teaching_days);
  const [newProg, setNewProg] = useState("");
  const programs = (s?.programs ?? []).filter((p) => p.department_id === dept.id);

  return (
    <div className="space-y-6">
      <section className="space-y-3 rounded-xl border bg-card p-6 shadow-card">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">{dept.code}</h2>
          <label className="flex items-center gap-2 text-sm">Active
            <Switch checked={dept.is_active} onCheckedChange={(v) => run(supabase.from("departments").update({ is_active: v }).eq("id", dept.id), v ? "Activated" : "Deactivated", refresh)} />
          </label>
        </div>
        <Input value={name} onChange={(e) => setName(e.target.value)} aria-label="Department name" />
        <Textarea placeholder="Description" value={desc} onChange={(e) => setDesc(e.target.value)} />
        <div>
          <p className="mb-2 text-sm font-medium">Teaching days</p>
          <div className="flex flex-wrap gap-2">
            {DAY_SHORT.map((d, i) => (
              <button key={d} type="button" onClick={() => setDays(days.includes(i) ? days.filter((x) => x !== i) : [...days, i].sort())}
                className={`rounded-md border px-3 py-1.5 text-sm ${days.includes(i) ? "border-primary bg-primary text-primary-foreground" : ""}`} aria-pressed={days.includes(i)}>{d}</button>
            ))}
          </div>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => run(supabase.from("departments").update({ name, description: desc || null, teaching_days: days }).eq("id", dept.id), "Saved", refresh)}>Save</Button>
          {isSuper && <Button variant="outline" onClick={() => {
            if (!confirm(`Delete ${dept.code} and ALL its programs, courses and routines? This cannot be undone.`)) return;
            run(supabase.from("departments").delete().eq("id", dept.id), "Department deleted", () => { logAction("department_deleted", "departments", null, { code: dept.code }); refresh(); });
          }}><Trash2 className="mr-1 h-4 w-4" />Delete</Button>}
        </div>
      </section>

      <section className="rounded-xl border bg-card p-6 shadow-card">
        <h3 className="font-semibold">Programs, semesters & sections</h3>
        <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!newProg.trim()) return;
          run(supabase.from("programs").insert({ department_id: dept.id, name: newProg.trim() }), "Program added", () => { setNewProg(""); refresh(); }); }}>
          <Input placeholder="New program (e.g. B.Sc. in CSE)" value={newProg} onChange={(e) => setNewProg(e.target.value)} />
          <Button size="sm"><Plus className="h-4 w-4" /></Button>
        </form>
        <div className="mt-4 space-y-4">
          {programs.map((p) => {
            const sems = (s?.semesters ?? []).filter((x) => x.program_id === p.id);
            return (
              <div key={p.id} className="rounded-lg border p-4">
                <div className="flex items-center justify-between">
                  <p className="font-semibold">{p.name}</p>
                  <Button variant="ghost" size="icon" aria-label="Delete program" onClick={() => confirm(`Delete program ${p.name}?`) && run(supabase.from("programs").delete().eq("id", p.id), "Deleted", refresh)}><Trash2 className="h-4 w-4" /></Button>
                </div>
                <AddInline placeholder="Semester label, e.g. Fall-26 (1/1)" onAdd={(v) => run(supabase.from("semesters").insert({ program_id: p.id, label: v, sort_order: sems.length }), "Semester added", refresh)} />
                <ul className="mt-3 space-y-2">
                  {sems.map((sm) => {
                    const secs = (s?.sections ?? []).filter((x) => x.semester_id === sm.id);
                    return (
                      <li key={sm.id} className="rounded-md bg-muted p-3">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-medium">{sm.label}</span>
                          <div className="flex items-center gap-2">
                            <Switch checked={sm.is_active} aria-label="Semester active" onCheckedChange={(v) => run(supabase.from("semesters").update({ is_active: v }).eq("id", sm.id), "Updated", refresh)} />
                            <Button variant="ghost" size="icon" aria-label="Delete semester" onClick={() => confirm(`Delete ${sm.label}?`) && run(supabase.from("semesters").delete().eq("id", sm.id), "Deleted", refresh)}><Trash2 className="h-4 w-4" /></Button>
                          </div>
                        </div>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          {secs.map((x) => (
                            <span key={x.id} className="inline-flex items-center gap-1 rounded-full bg-card px-2.5 py-1 text-xs">
                              Section {x.name}
                              <button aria-label={`Delete section ${x.name}`} onClick={() => confirm(`Delete section ${x.name} and its routine?`) && run(supabase.from("sections").delete().eq("id", x.id), "Deleted", refresh)}><Trash2 className="h-3 w-3" /></button>
                            </span>
                          ))}
                          <AddInline small placeholder="Section (e.g. A)" onAdd={(v) => run(supabase.from("sections").insert({ semester_id: sm.id, name: v }), "Section added", refresh)} />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function AddInline({ placeholder, onAdd, small }: { placeholder: string; onAdd: (v: string) => void; small?: boolean }) {
  const [v, setV] = useState("");
  return (
    <form className={`flex gap-2 ${small ? "" : "mt-3"}`} onSubmit={(e) => { e.preventDefault(); if (v.trim()) { onAdd(v.trim()); setV(""); } }}>
      <Input className={small ? "h-8 w-36 text-xs" : ""} placeholder={placeholder} value={v} onChange={(e) => setV(e.target.value)} />
      <Button size="sm" variant="secondary" className={small ? "h-8" : ""}><Plus className="h-4 w-4" /></Button>
    </form>
  );
}

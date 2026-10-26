import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useCatalog, useMe, useStructure, canManageDept } from "@/lib/data";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState } from "@/components/PageHeader";

export const Route = createFileRoute("/_authenticated/admin/catalog")({
  component: Catalog,
});

function Catalog() {
  const { data: me } = useMe();
  const { data: s } = useStructure();
  const depts = (s?.departments ?? []).filter((d) => canManageDept(me, d.id));
  const [dept, setDept] = useState<string>("");
  const deptId = dept || depts[0]?.id;
  const { data } = useCatalog(deptId);
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: ["catalog"] });
  const [c, setC] = useState({ code: "", title: "", credits: "" });
  const [t, setT] = useState({ name: "", initials: "", email: "" });

  if (!deptId) return <EmptyState title="Create a department first" />;

  const err = (e: { message: string } | null, ok: string) => {
    if (e) toast.error(e.message.includes("duplicate") ? "That course code already exists" : e.message);
    else { toast.success(ok); refresh(); }
    return !e;
  };

  return (
    <div className="space-y-6">
      <Select value={deptId} onValueChange={setDept}>
        <SelectTrigger className="w-64" aria-label="Department"><SelectValue /></SelectTrigger>
        <SelectContent>{depts.map((d) => <SelectItem key={d.id} value={d.id}>{d.code} — {d.name}</SelectItem>)}</SelectContent>
      </Select>
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border bg-card p-6 shadow-card">
          <h2 className="font-semibold">Courses</h2>
          <form className="mt-3 grid grid-cols-[1fr_2fr_80px_auto] gap-2" onSubmit={async (e) => {
            e.preventDefault();
            if (!c.code.trim() || !c.title.trim()) return toast.error("Code and title are required");
            const { error } = await supabase.from("courses").insert({ department_id: deptId, code: c.code.trim().toUpperCase(), title: c.title.trim(), credits: c.credits ? Number(c.credits) : null });
            if (err(error, "Course added")) setC({ code: "", title: "", credits: "" });
          }}>
            <Input placeholder="Code" value={c.code} onChange={(e) => setC({ ...c, code: e.target.value })} />
            <Input placeholder="Title" value={c.title} onChange={(e) => setC({ ...c, title: e.target.value })} />
            <Input placeholder="Cr." type="number" step="0.5" value={c.credits} onChange={(e) => setC({ ...c, credits: e.target.value })} />
            <Button size="icon" aria-label="Add course"><Plus className="h-4 w-4" /></Button>
          </form>
          <ul className="mt-4 divide-y">
            {data?.courses.map((x) => (
              <li key={x.id} className="flex items-center justify-between py-2 text-sm">
                <span><span className="font-semibold">{x.code}</span> · {x.title}{x.credits != null && <span className="text-muted-foreground"> · {x.credits} cr</span>}</span>
                <Button variant="ghost" size="icon" aria-label="Delete course" onClick={async () => {
                  if (!confirm(`Delete ${x.code}?`)) return;
                  const { error } = await supabase.from("courses").delete().eq("id", x.id);
                  err(error && { message: error.message.includes("foreign") ? "This course is used in a routine. Remove those classes first." : error.message }, "Deleted");
                }}><Trash2 className="h-4 w-4" /></Button>
              </li>
            ))}
          </ul>
        </section>
        <section className="rounded-xl border bg-card p-6 shadow-card">
          <h2 className="font-semibold">Teachers</h2>
          <form className="mt-3 grid grid-cols-[2fr_1fr_2fr_auto] gap-2" onSubmit={async (e) => {
            e.preventDefault();
            if (!t.name.trim()) return toast.error("Name is required");
            const { error } = await supabase.from("teachers").insert({ department_id: deptId, name: t.name.trim(), initials: t.initials.trim() || null, email: t.email.trim() || null });
            if (err(error, "Teacher added")) setT({ name: "", initials: "", email: "" });
          }}>
            <Input placeholder="Name" value={t.name} onChange={(e) => setT({ ...t, name: e.target.value })} />
            <Input placeholder="Initials" value={t.initials} onChange={(e) => setT({ ...t, initials: e.target.value })} />
            <Input placeholder="Email (optional)" value={t.email} onChange={(e) => setT({ ...t, email: e.target.value })} />
            <Button size="icon" aria-label="Add teacher"><Plus className="h-4 w-4" /></Button>
          </form>
          <ul className="mt-4 divide-y">
            {data?.teachers.map((x) => (
              <li key={x.id} className="flex items-center justify-between py-2 text-sm">
                <span><span className="font-semibold">{x.name}</span>{x.initials && <span className="text-muted-foreground"> · {x.initials}</span>}</span>
                <Button variant="ghost" size="icon" aria-label="Delete teacher" onClick={async () => {
                  if (!confirm(`Delete ${x.name}?`)) return;
                  const { error } = await supabase.from("teachers").delete().eq("id", x.id);
                  err(error, "Deleted");
                }}><Trash2 className="h-4 w-4" /></Button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

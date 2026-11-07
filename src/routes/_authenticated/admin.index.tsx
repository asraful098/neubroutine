import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useMe, useSettings, useStructure } from "@/lib/data";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const Route = createFileRoute("/_authenticated/admin/")({
  staticData: { sitemap: false },
  component: Overview,
});

function Overview() {
  const { data: me } = useMe();
  const { data: s } = useStructure();
  const stats = useQuery({
    queryKey: ["admin-stats"],
    queryFn: async () => {
      const c = (t: "courses" | "teachers" | "routine_versions" | "announcements") => supabase.from(t).select("*", { count: "exact", head: true });
      const [a, b, v, n] = await Promise.all([c("courses"), c("teachers"), c("routine_versions"), c("announcements")]);
      return { courses: a.count ?? 0, teachers: b.count ?? 0, versions: v.count ?? 0, announcements: n.count ?? 0 };
    },
  });
  const cards = [
    ["Departments", s?.departments.length], ["Sections", s?.sections.length], ["Courses", stats.data?.courses],
    ["Teachers", stats.data?.teachers], ["Published versions", stats.data?.versions], ["Announcements", stats.data?.announcements],
  ];
  return (
    <div className="space-y-8">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
        {cards.map(([l, v]) => (
          <div key={l as string} className="rounded-xl border bg-card p-5 shadow-card">
            <p className="text-sm text-muted-foreground">{l}</p>
            <p className="mt-1 font-display text-3xl font-semibold">{v ?? "–"}</p>
          </div>
        ))}
      </div>
      {me?.isSuper && <Settings />}
      {me?.isSuper && <AccessManager />}
    </div>
  );
}

function Settings() {
  const { data } = useSettings();
  const qc = useQueryClient();
  const [tz, setTz] = useState<string | null>(null);
  const [fmt, setFmt] = useState<string | null>(null);
  async function save() {
    const { error } = await supabase.from("app_settings").update({ timezone: tz ?? data!.timezone, time_format: fmt ?? data!.time_format }).eq("id", 1);
    if (error) return toast.error(error.message);
    toast.success("Settings saved");
    qc.invalidateQueries({ queryKey: ["settings"] });
  }
  return (
    <section className="rounded-xl border bg-card p-6 shadow-card">
      <h2 className="font-semibold">University settings</h2>
      <div className="mt-4 flex flex-wrap items-end gap-3">
        <div className="space-y-1.5"><Label>Time zone</Label><Input value={tz ?? data?.timezone ?? ""} onChange={(e) => setTz(e.target.value)} className="w-56" /></div>
        <div className="space-y-1.5"><Label>Time format</Label>
          <Select value={fmt ?? data?.time_format} onValueChange={setFmt}>
            <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="12h">12-hour</SelectItem><SelectItem value="24h">24-hour</SelectItem></SelectContent>
          </Select>
        </div>
        <Button onClick={save}>Save</Button>
      </div>
    </section>
  );
}

function AccessManager() {
  const { data: s } = useStructure();
  const qc = useQueryClient();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"dept_admin" | "super_admin">("dept_admin");
  const [prog, setProg] = useState("");
  const [dept, setDept] = useState("");
  const [sem, setSem] = useState("");
  const [busy, setBusy] = useState(false);
  const admins = useQuery({ queryKey: ["admins"], queryFn: async () => (await supabase.rpc("list_admins")).data ?? [] });

  const programs = s?.programs ?? [];
  const depts = (s?.departments ?? []).filter((d) => !prog || programs.some((p) => p.id === prog && p.department_id === d.id));
  const sems = (s?.semesters ?? []).filter((x) => x.program_id === prog);
  const scoped = (admins.data ?? []).filter((a) => a.role === "dept_admin" && a.program_id === prog && a.department_id === dept && a.semester_id === sem);
  const ready = role === "super_admin" || (prog && dept && sem);
  const full = role === "dept_admin" && ready && scoped.length >= 2;
  const nm = {
    d: (id: string | null) => s?.departments.find((d) => d.id === id)?.code ?? "?",
    p: (id: string | null) => programs.find((p) => p.id === id)?.code || programs.find((p) => p.id === id)?.name,
    s: (id: string | null) => s?.semesters.find((x) => x.id === id)?.label,
  };

  async function grant() {
    const e = email.trim();
    if (!e || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) || e.length > 255) return toast.error("Enter a valid email");
    if (role === "dept_admin" && !ready) return toast.error("Choose program, department and semester");
    if (full) return toast.error("This program, department, and semester already have the maximum of 2 administrators.");
    setBusy(true);
    const { error } = await supabase.rpc("grant_admin_scoped", {
      _email: e, _role: role,
      _department: (role === "dept_admin" ? dept : null) as never,
      _program: (role === "dept_admin" ? prog : null) as never,
      _semester: (role === "dept_admin" ? sem : null) as never,
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Access granted");
    setEmail("");
    qc.invalidateQueries({ queryKey: ["admins"] });
  }
  async function revoke(id: string) {
    if (!confirm("Remove this admin role?")) return;
    const { error } = await supabase.rpc("revoke_admin_role", { _role_id: id });
    if (error) return toast.error(error.message);
    toast.success("Access removed");
    qc.invalidateQueries({ queryKey: ["admins"] });
  }

  return (
    <section className="rounded-xl border bg-card p-6 shadow-card">
      <h2 className="font-semibold">Administrator access</h2>
      <p className="text-sm text-muted-foreground">The person must already have a registered account. Up to 2 administrators per program, department and semester.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div className="space-y-1.5"><Label>Email</Label><Input type="email" maxLength={255} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" /></div>
        <div className="space-y-1.5"><Label>Role</Label>
          <Select value={role} onValueChange={(v) => setRole(v as typeof role)}>
            <SelectTrigger aria-label="Role"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="dept_admin">Program Admin</SelectItem><SelectItem value="super_admin">Super Admin</SelectItem></SelectContent>
          </Select>
        </div>
        {role === "dept_admin" && (<>
          <div className="space-y-1.5"><Label>Program</Label>
            <Select value={prog} onValueChange={(v) => { setProg(v); setSem(""); setDept(programs.find((p) => p.id === v)?.department_id ?? ""); }}>
              <SelectTrigger aria-label="Program"><SelectValue placeholder="Choose program" /></SelectTrigger>
              <SelectContent>{programs.filter((p) => p.is_active).map((p) => <SelectItem key={p.id} value={p.id}>{p.name} ({nm.d(p.department_id)})</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5"><Label>Department</Label>
            <Select value={dept} onValueChange={setDept} disabled={!prog}>
              <SelectTrigger aria-label="Department"><SelectValue placeholder="Choose department" /></SelectTrigger>
              <SelectContent>{depts.map((d) => <SelectItem key={d.id} value={d.id}>{d.code} — {d.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5"><Label>Semester</Label>
            <Select value={sem} onValueChange={setSem} disabled={!prog}>
              <SelectTrigger aria-label="Semester"><SelectValue placeholder="Choose semester" /></SelectTrigger>
              <SelectContent>{sems.map((x) => <SelectItem key={x.id} value={x.id}>{x.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        </>)}
        <div className="flex items-end gap-3">
          <Button onClick={grant} disabled={busy || !!full}>Grant access</Button>
          {role === "dept_admin" && ready && (
            <span className={`text-sm font-medium ${full ? "text-destructive" : "text-muted-foreground"}`}>Administrators: {scoped.length}/2</span>
          )}
        </div>
      </div>
      {full && <p className="mt-2 text-sm text-destructive">This program, department, and semester already have the maximum of 2 administrators.</p>}
      <ul className="mt-6 divide-y">
        {admins.data?.map((a) => (
          <li key={a.role_id} className="flex items-center justify-between gap-2 py-2 text-sm">
            <span className="min-w-0"><span className="font-medium">{a.full_name || a.email}</span>
              <span className="block text-muted-foreground sm:inline"> · {a.email} · {a.role === "super_admin" ? "Super Admin" : a.semester_id
                ? `Program Admin (${nm.p(a.program_id)} · ${nm.d(a.department_id)} · ${nm.s(a.semester_id)})`
                : `Department Admin (${nm.d(a.department_id)})`}</span></span>
            <Button variant="ghost" size="icon" onClick={() => revoke(a.role_id)} aria-label="Remove role"><Trash2 className="h-4 w-4" /></Button>
          </li>
        ))}
      </ul>
    </section>
  );
}

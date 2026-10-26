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
  const [dept, setDept] = useState<string>("");
  const admins = useQuery({ queryKey: ["admins"], queryFn: async () => (await supabase.rpc("list_admins")).data ?? [] });

  async function grant() {
    if (!email.trim()) return toast.error("Enter the user's email");
    if (role === "dept_admin" && !dept) return toast.error("Choose a department");
    const { error } = await supabase.rpc("grant_admin_role", { _email: email.trim(), _role: role, _department: role === "dept_admin" ? dept : (null as never) });
    if (error) return toast.error(error.message);
    toast.success("Access granted");
    setEmail("");
    qc.invalidateQueries({ queryKey: ["admins"] });
  }
  async function revoke(id: string) {
    if (!confirm("Remove this admin role?")) return;
    const { error } = await supabase.rpc("revoke_admin_role", { _role_id: id });
    if (error) return toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["admins"] });
  }

  return (
    <section className="rounded-xl border bg-card p-6 shadow-card">
      <h2 className="font-semibold">Administrator access</h2>
      <p className="text-sm text-muted-foreground">The person must already have an account.</p>
      <div className="mt-4 flex flex-wrap items-end gap-3">
        <div className="space-y-1.5"><Label>Email</Label><Input value={email} onChange={(e) => setEmail(e.target.value)} className="w-64" /></div>
        <div className="space-y-1.5"><Label>Role</Label>
          <Select value={role} onValueChange={(v) => setRole(v as typeof role)}>
            <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="dept_admin">Department Admin</SelectItem><SelectItem value="super_admin">Super Admin</SelectItem></SelectContent>
          </Select>
        </div>
        {role === "dept_admin" && (
          <div className="space-y-1.5"><Label>Department</Label>
            <Select value={dept} onValueChange={setDept}>
              <SelectTrigger className="w-52"><SelectValue placeholder="Choose" /></SelectTrigger>
              <SelectContent>{s?.departments.map((d) => <SelectItem key={d.id} value={d.id}>{d.code}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        )}
        <Button onClick={grant}>Grant</Button>
      </div>
      <ul className="mt-6 divide-y">
        {admins.data?.map((a) => (
          <li key={a.role_id} className="flex items-center justify-between py-2 text-sm">
            <span><span className="font-medium">{a.full_name || a.email}</span> <span className="text-muted-foreground">· {a.email} · {a.role === "super_admin" ? "Super Admin" : `Dept Admin (${s?.departments.find((d) => d.id === a.department_id)?.code ?? "?"})`}</span></span>
            <Button variant="ghost" size="icon" onClick={() => revoke(a.role_id)} aria-label="Remove role"><Trash2 className="h-4 w-4" /></Button>
          </li>
        ))}
      </ul>
    </section>
  );
}

import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useMe, useStructure, canManageDept, groupLabel } from "@/lib/data";
import { AcademicPicker, emptyAcademic, type AcademicValue } from "@/components/AcademicPicker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const Route = createFileRoute("/_authenticated/admin/announcements")({
  component: AdminAnnouncements,
});

const kinds = [["general", "General"], ["notice", "Special notice"], ["cancellation", "Class cancelled"], ["room_change", "Room change"], ["schedule_change", "Schedule change"]];

function AdminAnnouncements() {
  const { data: me } = useMe();
  const { data: s } = useStructure();
  const qc = useQueryClient();
  const [target, setTarget] = useState<AcademicValue>(emptyAcademic);
  const [title, setTitle] = useState("");
  const [msg, setMsg] = useState("");
  const [kind, setKind] = useState("general");
  const [expires, setExpires] = useState("");
  const list = useQuery({
    queryKey: ["admin-ann"],
    queryFn: async () => (await supabase.from("announcements").select("*").order("created_at", { ascending: false }).limit(100)).data ?? [],
  });
  const refresh = () => { qc.invalidateQueries({ queryKey: ["admin-ann"] }); qc.invalidateQueries({ queryKey: ["announcements"] }); };

  async function create() {
    if (!title.trim() || !msg.trim()) return toast.error("Title and message are required");
    if (!target.department_id && !me?.isSuper) return toast.error("Choose a department");
    const { error } = await supabase.from("announcements").insert({
      title: title.trim(), message: msg.trim(), kind, ...target, created_by: me!.user.id,
      expires_at: expires ? new Date(expires).toISOString() : null,
    });
    if (error) return toast.error(error.message);
    toast.success("Announcement published");
    setTitle(""); setMsg(""); setExpires("");
    refresh();
  }

  const audience = (a: AcademicValue) => {
    if (!a.department_id) return "Everyone";
    const d = s?.departments.find((x) => x.id === a.department_id)?.code;
    if (a.section_id) { const g = groupLabel(s, a.section_id); return `${d} · ${g?.sem?.label} · Sec ${g?.sec?.name}`; }
    if (a.semester_id) return `${d} · ${s?.semesters.find((x) => x.id === a.semester_id)?.label}`;
    if (a.program_id) return `${d} · ${s?.programs.find((x) => x.id === a.program_id)?.name}`;
    return d;
  };

  return (
    <div className="space-y-6">
      <section className="space-y-4 rounded-xl border bg-card p-6 shadow-card">
        <h2 className="font-semibold">New announcement</h2>
        <AcademicPicker value={target} onChange={setTarget} allowAny departmentFilter={(id) => canManageDept(me, id)} />
        <div className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr]">
          <div className="space-y-1.5"><Label>Title</Label><Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={150} /></div>
          <div className="space-y-1.5"><Label>Type</Label>
            <Select value={kind} onValueChange={setKind}><SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{kinds.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent></Select>
          </div>
          <div className="space-y-1.5"><Label>Expires (optional)</Label><Input type="datetime-local" value={expires} onChange={(e) => setExpires(e.target.value)} /></div>
        </div>
        <div className="space-y-1.5"><Label>Message</Label><Textarea value={msg} onChange={(e) => setMsg(e.target.value)} maxLength={2000} /></div>
        <p className="text-sm text-muted-foreground">Audience: <span className="font-medium text-foreground">{audience(target)}</span></p>
        <Button onClick={create}>Publish</Button>
      </section>
      <ul className="space-y-2">
        {list.data?.map((a) => {
          const expired = a.expires_at && new Date(a.expires_at) < new Date();
          return (
            <li key={a.id} className="flex items-start justify-between gap-3 rounded-xl border bg-card p-4">
              <div>
                <div className="flex flex-wrap gap-2 text-xs"><Badge variant="secondary">{a.kind.replace("_", " ")}</Badge><span className="text-muted-foreground">{audience(a)}</span>{expired && <Badge variant="outline">Expired</Badge>}</div>
                <p className="mt-1 font-semibold">{a.title}</p>
                <p className="text-sm text-muted-foreground">{a.message}</p>
              </div>
              <div className="flex items-center gap-2">
                <Switch checked={a.is_published} aria-label="Published" onCheckedChange={async (v) => { await supabase.from("announcements").update({ is_published: v }).eq("id", a.id); refresh(); }} />
                <Button variant="ghost" size="icon" aria-label="Delete" onClick={async () => { if (!confirm("Delete this announcement?")) return; await supabase.from("announcements").delete().eq("id", a.id); refresh(); }}><Trash2 className="h-4 w-4" /></Button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

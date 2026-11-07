import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Trash2, Pencil, Loader2 } from "lucide-react";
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
import { AnnouncementGallery } from "@/components/AnnouncementGallery";
import { AnnouncementImagePicker, type PendingImage } from "@/components/AnnouncementImagePicker";
import { useAnnouncementImages, prepareAnnouncementImage } from "@/lib/announcement-images";
import { uploadAnnouncementImage, removeAnnouncementImages } from "@/lib/announcement-images.functions";
import type { Announcement } from "@/lib/data";

export const Route = createFileRoute("/_authenticated/admin/announcements")({
  staticData: { sitemap: false },
  head: () => ({ meta: [{ title: "Manage announcements — NEUB Smart Routine" }, { name: "description", content: "Publish and edit university announcements with protected image attachments." }, { property: "og:title", content: "Manage announcements — NEUB Smart Routine" }, { property: "og:description", content: "Publish and edit university announcements with protected image attachments." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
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
  const [editing, setEditing] = useState<Announcement | null>(null);
  const [pending, setPending] = useState<PendingImage[]>([]);
  const [removedIds, setRemovedIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const existing = useAnnouncementImages(editing?.id ?? "00000000-0000-0000-0000-000000000000");
  const upload = useServerFn(uploadAnnouncementImage);
  const removeImages = useServerFn(removeAnnouncementImages);
  const pendingRef = useRef(pending);
  pendingRef.current = pending;
  useEffect(() => () => pendingRef.current.forEach((image) => URL.revokeObjectURL(image.preview)), []);
  const list = useQuery({
    queryKey: ["admin-ann"],
    queryFn: async () => { const result = await supabase.from("announcements").select("*").order("created_at", { ascending: false }).limit(100); if (result.error) throw result.error; return result.data; },
  });
  const refresh = () => { qc.invalidateQueries({ queryKey: ["admin-ann"] }); qc.invalidateQueries({ queryKey: ["announcements"] }); qc.invalidateQueries({ queryKey: ["announcement-images"] }); };

  function reset() {
    pending.forEach((i) => URL.revokeObjectURL(i.preview));
    setPending([]); setRemovedIds([]); setEditing(null); setTitle(""); setMsg(""); setExpires(""); setKind("general");
  }

  function edit(a: Announcement) {
    reset(); setEditing(a); setTitle(a.title); setMsg(a.message); setKind(a.kind);
    setTarget({ department_id: a.department_id, program_id: a.program_id, semester_id: a.semester_id, section_id: a.section_id });
    if (a.expires_at) { const date = new Date(a.expires_at); setExpires(new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)); }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function create() {
    if (busy || !me) return;
    if (!title.trim() || !msg.trim()) return toast.error("Title and message are required");
    if (!target.department_id && !me?.isSuper) return toast.error("Choose a department");
    setBusy(true);
    let newId: string | null = null;
    const uploadedIds: string[] = [];
    try {
      // Process and validate every selected file before changing the announcement.
      const prepared = [];
      for (const image of pending) prepared.push(await prepareAnnouncementImage(image.file));
      let id = editing?.id;
      if (!id) {
        const created = await supabase.from("announcements").insert({ title: title.trim(), message: msg.trim(), kind, ...target, created_by: me.user.id, is_published: false, expires_at: expires ? new Date(expires).toISOString() : null }).select("id").single();
        if (created.error) throw created.error;
        id = created.data.id; newId = id;
      }
      for (const image of prepared) { const result = await upload({ data: { ...image, announcementId: id } }); uploadedIds.push(result.id); }
      const saved = await supabase.from("announcements").update({ title: title.trim(), message: msg.trim(), kind, ...target, is_published: editing?.is_published ?? true, expires_at: expires ? new Date(expires).toISOString() : null }).eq("id", id);
      if (saved.error) throw saved.error;
      if (removedIds.length) await removeImages({ data: { announcementId: id, imageIds: removedIds } });
      toast.success(editing ? "Announcement saved" : "Announcement published"); reset();
    } catch (error) {
      // Roll back failed new uploads so retrying does not duplicate attachments.
      try {
        if (newId) await removeImages({ data: { announcementId: newId, deleteAnnouncement: true } });
        else if (editing && uploadedIds.length) await removeImages({ data: { announcementId: editing.id, imageIds: uploadedIds } });
      } catch { toast.error("Some images could not be cleaned up. Open the announcement and try again."); }
      toast.error(error instanceof Error ? error.message : "Announcement could not be saved.");
    } finally { setBusy(false); refresh(); }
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
        <h2 className="font-semibold">{editing ? "Edit announcement" : "New announcement"}</h2>
        <fieldset disabled={busy} className="space-y-4">
        <AcademicPicker value={target} onChange={setTarget} allowAny departmentFilter={(id) => canManageDept(me, id)} />
        <div className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr]">
          <div className="space-y-1.5"><Label htmlFor="announcement-title">Title</Label><Input id="announcement-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={150} /></div>
          <div className="space-y-1.5"><Label>Type</Label>
            <Select value={kind} onValueChange={setKind}><SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{kinds.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent></Select>
          </div>
          <div className="space-y-1.5"><Label>Expires (optional)</Label><Input type="datetime-local" value={expires} onChange={(e) => setExpires(e.target.value)} /></div>
        </div>
        <div className="space-y-1.5"><Label htmlFor="announcement-message">Message</Label><Textarea id="announcement-message" value={msg} onChange={(e) => setMsg(e.target.value)} maxLength={2000} /></div>
        {editing && existing.isLoading && <p className="text-sm text-muted-foreground">Loading attached images…</p>}
        {existing.isError && editing && <p className="text-sm text-destructive">Existing images could not be loaded.</p>}
        <AnnouncementImagePicker pending={pending} existing={(existing.data ?? []).filter((i) => !removedIds.includes(i.id))} onPendingChange={setPending} onRemoveExisting={(id) => setRemovedIds((ids) => [...ids, id])} disabled={busy} />
        <p className="text-sm text-muted-foreground">Audience: <span className="font-medium text-foreground">{audience(target)}</span></p>
        <div className="flex gap-2"><Button disabled={busy} onClick={create}>{busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{editing ? "Save changes" : "Publish"}</Button>{editing && <Button variant="outline" disabled={busy} onClick={reset}>Cancel</Button>}</div>
        </fieldset>
      </section>
      {list.isError && <p className="text-sm text-destructive">Announcements could not be loaded.</p>}
      <ul className="space-y-2">
        {list.data?.map((a) => {
          const expired = a.expires_at && new Date(a.expires_at) < new Date();
          return (
            <li key={a.id} className="flex items-start justify-between gap-3 rounded-xl border bg-card p-4">
               <div className="min-w-0 flex-1">
                <div className="flex flex-wrap gap-2 text-xs"><Badge variant="secondary">{a.kind.replace("_", " ")}</Badge><span className="text-muted-foreground">{audience(a)}</span>{expired && <Badge variant="outline">Expired</Badge>}</div>
                <p className="mt-1 break-words font-semibold">{a.title}</p>
                <p className="whitespace-pre-line break-words text-sm text-muted-foreground">{a.message}</p>
                <AnnouncementGallery announcementId={a.id} />
              </div>
              <div className="flex shrink-0 flex-col items-center gap-2 sm:flex-row">
                <Switch checked={a.is_published} disabled={busy} aria-label="Published" onCheckedChange={async (v) => { const result = await supabase.from("announcements").update({ is_published: v }).eq("id", a.id); if (result.error) toast.error(result.error.message); refresh(); }} />
                <Button variant="ghost" size="icon" title="Edit announcement" aria-label="Edit announcement" disabled={busy} onClick={() => edit(a)}><Pencil className="h-4 w-4" /></Button>
                <Button variant="ghost" size="icon" title="Delete announcement" aria-label="Delete" disabled={busy} onClick={async () => { if (!confirm("Delete this announcement and its images?")) return; setBusy(true); try { await removeImages({ data: { announcementId: a.id, deleteAnnouncement: true } }); if (editing?.id === a.id) reset(); toast.success("Announcement deleted"); } catch (error) { toast.error(error instanceof Error ? error.message : "Could not delete announcement"); } finally { setBusy(false); refresh(); } }}><Trash2 className="h-4 w-4" /></Button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

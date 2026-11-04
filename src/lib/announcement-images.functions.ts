import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { validateAnnouncementImage, matchesImageSignature } from "./announcement-image-rules";

export const uploadAnnouncementImage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ announcementId: z.string().uuid(), filename: z.string().max(255), type: z.string(), base64: z.string().max(6990510), width: z.number().int().positive(), height: z.number().int().positive() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: announcement, error: readError } = await context.supabase.from("announcements").select("department_id").eq("id", data.announcementId).single();
    if (readError || !announcement) throw new Error("Announcement not found.");
    const permission = announcement.department_id
      ? await context.supabase.rpc("can_manage_department", { _user_id: context.userId, _dept: announcement.department_id })
      : await context.supabase.rpc("is_super_admin", { _user_id: context.userId });
    if (permission.error || !permission.data) throw new Error("Not authorized to attach images.");
    const bytes = Uint8Array.from(atob(data.base64), (c) => c.charCodeAt(0));
    const invalid = validateAnnouncementImage({ type: data.type, size: bytes.length });
    if (invalid || !matchesImageSignature(bytes, data.type)) throw new Error(invalid || "Invalid image content.");
    const ext = data.type === "image/jpeg" ? "jpg" : data.type === "image/png" ? "png" : "webp";
    const path = `${data.announcementId}/${crypto.randomUUID()}.${ext}`;
    const uploaded = await context.supabase.storage.from("announcement-images").upload(path, bytes, { contentType: data.type, upsert: false });
    if (uploaded.error) throw uploaded.error;
    const url = `${import.meta.env['VITE_SUPABASE_URL']}/storage/v1/object/authenticated/announcement-images/${path}`;
    const inserted = await context.supabase.from("announcement_images").insert({ announcement_id: data.announcementId, storage_path: path, url, filename: data.filename, mime_type: data.type, size_bytes: bytes.length, width: data.width, height: data.height }).select().single();
    if (inserted.error) {
      await context.supabase.storage.from("announcement-images").remove([path]);
      throw inserted.error;
    }
    return inserted.data;
  });

export const removeAnnouncementImages = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ announcementId: z.string().uuid(), imageIds: z.array(z.string().uuid()).optional(), deleteAnnouncement: z.boolean().optional() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: announcement, error } = await context.supabase.from("announcements").select("department_id").eq("id", data.announcementId).single();
    if (error || !announcement) throw new Error("Announcement not found.");
    const permission = announcement.department_id
      ? await context.supabase.rpc("can_manage_department", { _user_id: context.userId, _dept: announcement.department_id })
      : await context.supabase.rpc("is_super_admin", { _user_id: context.userId });
    if (permission.error || !permission.data) throw new Error("Not authorized to remove images.");
    let query = context.supabase.from("announcement_images").select("id, storage_path").eq("announcement_id", data.announcementId);
    if (!data.deleteAnnouncement) query = query.in("id", data.imageIds ?? []);
    const images = await query;
    if (images.error) throw images.error;
    // Include unfinished uploads when deleting the whole announcement.
    let paths = images.data.map((i) => i.storage_path);
    if (data.deleteAnnouncement) {
      const listed = await context.supabase.storage.from("announcement-images").list(data.announcementId, { limit: 1000 });
      if (listed.error) throw listed.error;
      paths = [...new Set([...paths, ...listed.data.map((i) => `${data.announcementId}/${i.name}`)])];
    }
    if (paths.length) {
      const removed = await context.supabase.storage.from("announcement-images").remove(paths);
      if (removed.error) throw removed.error;
    }
    const deleted = data.deleteAnnouncement
      ? await context.supabase.from("announcements").delete().eq("id", data.announcementId)
      : await context.supabase.from("announcement_images").delete().in("id", images.data.map((i) => i.id));
    if (deleted.error) throw deleted.error;
    return { success: true };
  });
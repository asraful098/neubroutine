import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { validateAnnouncementImage } from "./announcement-image-rules";

export function useAnnouncementImages(announcementId: string) {
  return useQuery({
    queryKey: ["announcement-images", announcementId],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("announcement_images").select("*").eq("announcement_id", announcementId).order("created_at");
      if (error) throw error;
      return Promise.all(data.map(async (image) => {
        const signed = await supabase.storage.from("announcement-images").createSignedUrl(image.storage_path, 600);
        if (signed.error) throw signed.error;
        return { ...image, signedUrl: signed.data.signedUrl };
      }));
    },
  });
}

export async function prepareAnnouncementImage(file: File) {
  const error = validateAnnouncementImage(file);
  if (error) throw new Error(error);
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 1920 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Image processing unavailable.");
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((result) => result ? resolve(result) : reject(new Error("Unable to process image.")), "image/webp", 0.85));
    const output = blob.size < file.size || scale < 1 ? blob : file;
    const bytes = new Uint8Array(await output.arrayBuffer());
    let binary = "";
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return { filename: file.name, type: output.type, base64: btoa(binary), width: canvas.width, height: canvas.height };
  } finally { bitmap.close(); }
}
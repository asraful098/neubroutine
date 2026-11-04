import { useRef } from "react";
import { ImagePlus, Replace, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { validateAnnouncementImage } from "@/lib/announcement-image-rules";

export type PendingImage = { id: string; file: File; preview: string };
type ExistingImage = { id: string; filename: string; signedUrl: string };

export function AnnouncementImagePicker({ pending, existing, onPendingChange, onRemoveExisting, disabled }: {
  pending: PendingImage[]; existing: ExistingImage[];
  onPendingChange: (images: PendingImage[]) => void;
  onRemoveExisting: (id: string) => void; disabled: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const replacement = useRef<{ id: string; stored: boolean } | null>(null);
  const remove = (id: string) => {
    const image = pending.find((i) => i.id === id);
    if (image) URL.revokeObjectURL(image.preview);
    onPendingChange(pending.filter((i) => i.id !== id));
  };
  return <div className="space-y-3">
    <Button type="button" variant="outline" disabled={disabled} onClick={() => { replacement.current = null; input.current?.click(); }}><ImagePlus className="mr-2 h-4 w-4" />Add images</Button>
    <input ref={input} type="file" className="hidden" accept="image/jpeg,image/png,image/webp" multiple aria-label="Announcement images" disabled={disabled} onChange={(event) => {
      const files = Array.from(event.target.files ?? []);
      event.target.value = "";
      const accepted = files.filter((file) => { const error = validateAnnouncementImage(file); if (error) toast.error(`${file.name}: ${error}`); return !error; });
      if (!accepted.length) return;
      const replace = replacement.current;
      let next = pending;
      if (replace) {
        if (replace.stored) onRemoveExisting(replace.id);
        else { const old = pending.find((i) => i.id === replace.id); if (old) URL.revokeObjectURL(old.preview); next = pending.filter((i) => i.id !== replace.id); }
      }
      onPendingChange([...next, ...(replace ? accepted.slice(0, 1) : accepted).map((file) => ({ id: crypto.randomUUID(), file, preview: URL.createObjectURL(file) }))]);
      replacement.current = null;
    }} />
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {[...existing.map((i) => ({ ...i, preview: i.signedUrl, stored: true })), ...pending.map((i) => ({ ...i, filename: i.file.name, stored: false }))].map((image) => <div key={image.id} className="min-w-0 overflow-hidden rounded-lg border bg-muted">
        <img src={image.preview} alt={image.filename} className="aspect-[4/3] w-full object-contain" />
        <div className="flex items-center gap-1 p-2"><span className="min-w-0 flex-1 truncate text-xs">{image.filename}</span>
          <Button size="icon" variant="ghost" title="Replace image" aria-label={`Replace ${image.filename}`} disabled={disabled} onClick={() => { replacement.current = { id: image.id, stored: image.stored }; input.current?.click(); }}><Replace className="h-4 w-4" /></Button>
          <Button size="icon" variant="ghost" title="Remove image" aria-label={`Remove ${image.filename}`} disabled={disabled} onClick={() => image.stored ? onRemoveExisting(image.id) : remove(image.id)}><X className="h-4 w-4" /></Button>
        </div>
      </div>)}
    </div>
  </div>;
}
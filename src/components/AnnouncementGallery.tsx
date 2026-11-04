import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useAnnouncementImages } from "@/lib/announcement-images";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";

export function AnnouncementGallery({ announcementId }: { announcementId: string }) {
  const images = useAnnouncementImages(announcementId);
  const [active, setActive] = useState<number | null>(null);
  const items = images.data ?? [];
  if (images.isError) return <p className="mt-3 text-sm text-destructive">Images could not be loaded.</p>;
  if (!items.length) return null;
  const selected = active === null ? undefined : items[active];
  const move = (direction: number) => setActive((current) => current === null ? 0 : (current + direction + items.length) % items.length);
  return <>
    <div className={`mt-4 grid gap-2 ${items.length > 1 ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-1"}`}>
      {items.map((image, i) => <Button key={image.id} variant="ghost" className="h-auto min-w-0 overflow-hidden rounded-lg border bg-muted p-0" aria-label={`View image ${i + 1}: ${image.filename}`} onClick={() => setActive(i)}>
        <img src={image.signedUrl} alt={image.filename} loading="lazy" className="aspect-[4/3] w-full object-contain" />
      </Button>)}
    </div>
    <Dialog open={active !== null} onOpenChange={(open) => { if (!open) setActive(null); }}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-5xl" onKeyDown={(e) => { if (e.key === "ArrowLeft") move(-1); if (e.key === "ArrowRight") move(1); }}>
        <DialogTitle className="break-all pr-8">{selected?.filename}</DialogTitle>
        <DialogDescription className="sr-only">Announcement attachment viewer</DialogDescription>
        {selected && <img src={selected.signedUrl} alt={selected.filename} className="max-h-[70dvh] w-full object-contain" />}
        {items.length > 1 && <div className="flex items-center justify-between"><Button variant="outline" size="icon" aria-label="Previous image" onClick={() => move(-1)}><ChevronLeft /></Button><span className="text-sm text-muted-foreground">{(active ?? 0) + 1} / {items.length}</span><Button variant="outline" size="icon" aria-label="Next image" onClick={() => move(1)}><ChevronRight /></Button></div>}
      </DialogContent>
    </Dialog>
  </>;
}
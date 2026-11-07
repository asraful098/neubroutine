import { createFileRoute } from "@tanstack/react-router";
import { Megaphone } from "lucide-react";
import { useMyAnnouncements } from "@/lib/data";
import { PageHeader, EmptyState } from "@/components/PageHeader";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { AnnouncementGallery } from "@/components/AnnouncementGallery";

export const Route = createFileRoute("/_authenticated/announcements")({
  staticData: { sitemap: false },
  head: () => ({ meta: [{ title: "Announcements — NEUB Smart Routine" }, { name: "description", content: "University notices, cancellations and room changes with image attachments." }, { property: "og:title", content: "Announcements — NEUB Smart Routine" }, { property: "og:description", content: "University notices, cancellations and room changes with image attachments." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Announcements,
});

function Announcements() {
  const { data, isLoading } = useMyAnnouncements();
  return (
    <div>
      <PageHeader title="Announcements" subtitle="Only notices relevant to your department and section are shown." />
      {isLoading ? <Skeleton className="h-40" /> : !data?.length ? (
        <EmptyState icon={<Megaphone />} title="No current announcements" />
      ) : (
        <div className="space-y-3">
          {data.map((a) => (
            <article key={a.id} className="rounded-xl border bg-card p-5 shadow-card">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={a.kind === "cancellation" ? "destructive" : "secondary"} className="capitalize">{a.kind.replace("_", " ")}</Badge>
                <span className="text-xs text-muted-foreground">{new Date(a.publish_at).toLocaleString()}</span>
                {a.expires_at && <span className="text-xs text-muted-foreground">· until {new Date(a.expires_at).toLocaleDateString()}</span>}
              </div>
              <h2 className="mt-2 text-lg font-semibold">{a.title}</h2>
              <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">{a.message}</p>
              <AnnouncementGallery announcementId={a.id} />
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { CalendarOff, Megaphone, Sparkles } from "lucide-react";
import { useMe, useStructure, usePublishedRoutine, useSettings, useMyAnnouncements, useCatalog, groupLabel } from "@/lib/data";
import { DAY_NAMES, classStatus, formatDuration, nowInZone, toMinutes } from "@/lib/time";
import { useNow } from "@/hooks/use-online";
import { ClassCard } from "@/components/ClassCard";
import { ClassUpdatesSection } from "@/components/ClassUpdatesSection";
import { ExtraSemesters } from "@/components/ExtraSemesters";
import { EmptyState } from "@/components/PageHeader";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { AnnouncementGallery } from "@/components/AnnouncementGallery";

export const Route = createFileRoute("/_authenticated/dashboard")({
  staticData: { sitemap: false },
  head: () => ({ meta: [{ title: "Today — NEUB Smart Routine" }, { name: "description", content: "Your daily classes, class updates and university announcements." }, { property: "og:title", content: "Today — NEUB Smart Routine" }, { property: "og:description", content: "Your daily classes, class updates and university announcements." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Dashboard,
});

function greeting(min: number) {
  if (min < 12 * 60) return "Good morning";
  if (min < 17 * 60) return "Good afternoon";
  return "Good evening";
}

function Dashboard() {
  const { data: me, isLoading } = useMe();
  const { data: s } = useStructure();
  const { data: settings } = useSettings();
  const catalog = useCatalog(me?.profile?.department_id);
  const sectionId = me?.profile?.section_id;
  const routine = usePublishedRoutine(sectionId);
  const ann = useMyAnnouncements(!!sectionId);
  const now = useNow(30_000);

  if (isLoading) return <Skeleton className="h-40" />;
  if (!sectionId) return <Navigate to="/onboarding" />;

  const tz = settings?.timezone ?? "Asia/Dhaka";
  const fmt = settings?.time_format ?? "12h";
  const { day, minutes } = nowInZone(tz, now);
  const g = groupLabel(s, sectionId);
  const today = (routine.data?.items ?? []).filter((i) => i.day_of_week === day).sort((a, b) => toMinutes(a.start_time) - toMinutes(b.start_time));
  const next = today.find((i) => i.status !== "cancelled" && toMinutes(i.start_time) > minutes);
  const dateStr = new Intl.DateTimeFormat("en-GB", { timeZone: tz, weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(now);

  return (
    <div className="space-y-8">
      <section className="overflow-hidden rounded-2xl bg-hero p-6 text-navy-foreground shadow-card sm:p-8">
        <p className="text-sm text-navy-foreground/70">{dateStr}</p>
        <h1 className="mt-1 text-2xl font-semibold sm:text-3xl">{greeting(minutes)}, {me?.profile?.full_name.split(" ")[0] || "there"}</h1>
        {g && (
          <p className="mt-3 flex flex-wrap gap-2 text-xs">
            {[g.dept?.code, g.prog?.name, g.sem?.label, `Section ${g.sec?.name}`].filter(Boolean).map((x) => (
              <span key={x} className="rounded-full bg-sidebar-accent px-2.5 py-1">{x}</span>
            ))}
          </p>
        )}
        {next && (
          <p className="mt-5 inline-flex items-center gap-2 rounded-lg bg-cyan px-3 py-2 text-sm font-semibold text-navy">
            <Sparkles className="h-4 w-4" /> Next: {next.course_code} in {formatDuration(toMinutes(next.start_time) - minutes)}
          </p>
        )}
        <p className="mt-4 text-xs text-navy-foreground/60">
          {routine.data ? `Routine v${routine.data.version_no} · updated ${new Date(routine.data.published_at).toLocaleString("en-GB", { timeZone: tz })}` : ""}
        </p>
      </section>

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-semibold">Today's Classes · {DAY_NAMES[day]}</h2>
          <Button asChild variant="outline" size="sm"><Link to="/timetable">Weekly view</Link></Button>
        </div>
        {routine.isLoading ? (
          <div className="grid gap-4 md:grid-cols-2">{[0, 1].map((i) => <Skeleton key={i} className="h-36" />)}</div>
        ) : routine.isError ? (
          <EmptyState title="Couldn't load your routine">Check your connection and try again.</EmptyState>
        ) : !routine.data ? (
          <EmptyState icon={<CalendarOff />} title="Routine not published yet">Your department hasn't published a routine for your section.</EmptyState>
        ) : today.length === 0 ? (
          <EmptyState icon={<CalendarOff />} title="No classes scheduled for today." />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {today.map((i) => (
              <ClassCard key={i.id} item={i} format={fmt} highlight={i.id === next?.id}
                status={classStatus(i.start_time, i.end_time, minutes, i.status === "cancelled")} />
            ))}
          </div>
        )}
      </section>

      <ClassUpdatesSection
        courses={catalog.data?.courses}
        sections={s?.sections}
        semesters={s?.semesters}
        timezone={tz}
        timeFormat={fmt}
      />

      <ExtraSemesters
        structure={s}
        programId={me?.profile?.program_id}
        mainSemesterId={me?.profile?.semester_id}
        mainSectionId={sectionId}
      />

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-semibold">Announcements</h2>
          <Link to="/announcements" className="text-sm font-medium text-primary hover:underline">See all</Link>
        </div>
        {(ann.data ?? []).length === 0 ? (
          <EmptyState icon={<Megaphone />} title="No current announcements" />
        ) : (
          <div className="space-y-3">
            {(ann.data ?? []).slice(0, 3).map((a) => (
              <div key={a.id} className="rounded-xl border bg-card p-4 shadow-card">
                <p className="text-xs font-semibold uppercase tracking-wide text-primary">{a.kind.replace("_", " ")}</p>
                <p className="font-semibold">{a.title}</p>
                <p className="mt-1 text-sm text-muted-foreground">{a.message}</p>
                <AnnouncementGallery announcementId={a.id} />
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

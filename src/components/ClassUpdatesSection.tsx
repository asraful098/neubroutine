import { useEffect, useMemo } from "react";
import { BellRing, CalendarClock } from "lucide-react";
import type { Course, Section, Semester } from "@/lib/data";
import {
  UPCOMING_TYPES, markUpdatesSeen, updateTypeLabel, updateTypeStyle,
  useClassUpdates, type ClassUpdate, type UpdateType,
} from "@/lib/class-updates";
import { formatTime } from "@/lib/time";
import { Badge } from "@/components/ui/badge";

function dateLabel(iso: string, tz: string) {
  return new Intl.DateTimeFormat("en-GB", { timeZone: tz, weekday: "short", day: "numeric", month: "short" }).format(new Date(`${iso}T00:00:00`));
}

export function ClassUpdatesSection({
  courses, sections, semesters, timezone, timeFormat,
}: {
  courses: Course[] | undefined;
  sections: Section[] | undefined;
  semesters: Semester[] | undefined;
  timezone: string;
  timeFormat: "12h" | "24h";
}) {
  const updates = useClassUpdates();

  // Mark as seen once the list has rendered.
  useEffect(() => {
    if (updates.data) {
      const t = setTimeout(markUpdatesSeen, 1500);
      return () => clearTimeout(t);
    }
  }, [updates.data]);

  const courseOf = useMemo(() => {
    const m = new Map<string, Course>();
    for (const c of courses ?? []) m.set(c.id, c);
    return m;
  }, [courses]);

  const scopeOf = (u: ClassUpdate) => {
    const sem = semesters?.find((x) => x.id === u.semester_id)?.label;
    const sec = sections?.find((x) => x.id === u.section_id)?.name;
    return [sem, sec ? `Sec ${sec}` : null].filter(Boolean).join(" · ");
  };

  const todayStr = new Intl.DateTimeFormat("en-CA", { timeZone: timezone }).format(new Date());
  const in7 = new Date(Date.now() + 7 * 864e5);
  const in7Str = new Intl.DateTimeFormat("en-CA", { timeZone: timezone }).format(in7);

  const upcoming = (updates.data ?? []).filter(
    (u) => UPCOMING_TYPES.includes(u.update_type as UpdateType) && u.class_date >= todayStr && u.class_date <= in7Str,
  );
  const rest = (updates.data ?? []).filter((u) => !upcoming.includes(u)).sort((a, b) => b.class_date.localeCompare(a.class_date));

  if (!updates.data || updates.data.length === 0) return null;

  const card = (u: ClassUpdate) => {
    const c = courseOf.get(u.course_id);
    return (
      <article key={u.id} className="rounded-xl border bg-card p-4 shadow-card">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Badge className={`border-0 ${updateTypeStyle[u.update_type as UpdateType] ?? "bg-muted"}`}>
            {u.update_type === "cancelled" ? "CANCELLED" : updateTypeLabel(u.update_type)}
          </Badge>
          <span className="font-medium text-muted-foreground">{dateLabel(u.class_date, timezone)}</span>
          {scopeOf(u) && <span className="text-muted-foreground">· {scopeOf(u)}</span>}
        </div>
        <p className="mt-1.5 font-semibold">{u.title}</p>
        {c && <p className="text-sm text-muted-foreground">{c.code} — {c.title}</p>}
        {u.description && <p className="mt-1 text-sm text-muted-foreground">{u.description}</p>}
        {(u.original_start_time || u.new_start_time || u.new_room) && (
          <p className="mt-2 rounded-md bg-muted px-2.5 py-1.5 text-xs text-muted-foreground">
            {u.original_start_time && (
              <>Original: {formatTime(u.original_start_time, timeFormat)}{u.original_end_time ? `–${formatTime(u.original_end_time, timeFormat)}` : ""}{u.original_room ? ` · Room ${u.original_room}` : ""}<br /></>
            )}
            {(u.new_start_time || u.new_room) && (
              <>Updated: {u.new_start_time ? `${formatTime(u.new_start_time, timeFormat)}${u.new_end_time ? `–${formatTime(u.new_end_time, timeFormat)}` : ""}` : "Time unchanged"}{u.new_room ? ` · Room ${u.new_room}` : ""}</>
            )}
          </p>
        )}
        <p className="mt-2 text-[11px] text-muted-foreground/70">
          Posted {new Date(u.publish_at).toLocaleString("en-GB", { timeZone: timezone })}
          {u.updated_at > u.created_at && ` · edited ${new Date(u.updated_at).toLocaleString("en-GB", { timeZone: timezone })}`}
        </p>
      </article>
    );
  };

  return (
    <section>
      <div className="mb-4 flex items-center gap-2">
        <BellRing className="h-5 w-5 text-primary" />
        <h2 className="text-xl font-semibold">Class Updates</h2>
      </div>
      {upcoming.length > 0 && (
        <div className="mb-4">
          <p className="mb-2 flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
            <CalendarClock className="h-4 w-4" /> Next 7 days
          </p>
          <div className="grid gap-3 md:grid-cols-2">{upcoming.map(card)}</div>
        </div>
      )}
      {rest.length > 0 && <div className="grid gap-3 md:grid-cols-2">{rest.map(card)}</div>}
    </section>
  );
}

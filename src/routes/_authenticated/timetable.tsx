import { createFileRoute, Navigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { AlertTriangle, CalendarOff } from "lucide-react";
import { useMe, useStructure, useSettings, groupLabel } from "@/lib/data";
import { DAY_NAMES, DAY_SHORT, formatTime, nowInZone, rangesOverlap, toMinutes } from "@/lib/time";
import {
  EXTRA_LABELS,
  useExtraSemesters,
  useRoutinesForSections,
  type RoutineGroup,
} from "@/lib/extra-semesters";
import { ClassCard } from "@/components/ClassCard";
import { PageHeader, EmptyState } from "@/components/PageHeader";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const Route = createFileRoute("/_authenticated/timetable")({
  staticData: { sitemap: false },
  head: () => ({ meta: [{ title: "Weekly timetable — NEUB Smart Routine" }, { name: "description", content: "Your full weekly class routine." }] }),
  component: Timetable,
});

type TaggedItem = RoutineGroup["items"][number] & { groupKey: string; tag: string; extraLabel?: string };

function Timetable() {
  const { data: me, isLoading } = useMe();
  const { data: s } = useStructure();
  const { data: settings } = useSettings();
  const sectionId = me?.profile?.section_id;
  const extras = useExtraSemesters(!!sectionId);
  const [day, setDay] = useState("all");
  const [q, setQ] = useState("");
  const [view, setView] = useState("main");
  const g = groupLabel(s, sectionId);
  const fmt = settings?.time_format ?? "12h";
  const today = nowInZone(settings?.timezone ?? "Asia/Dhaka").day;

  const extraSectionIds = useMemo(() => (extras.data ?? []).map((e) => e.section_id), [extras.data]);
  const allSectionIds = useMemo(
    () => (sectionId ? [sectionId, ...extraSectionIds] : []),
    [sectionId, extraSectionIds],
  );
  const routines = useRoutinesForSections(allSectionIds);

  const groups = useMemo<RoutineGroup[]>(() => {
    if (!s || !sectionId) return [];
    const out: RoutineGroup[] = [];
    const mainSem = s.semesters.find((x) => x.id === me?.profile?.semester_id);
    const mainSec = s.sections.find((x) => x.id === sectionId);
    const mainR = routines.data?.get(sectionId);
    out.push({
      key: "main",
      sectionId,
      semesterLabel: mainSem?.label ?? "My semester",
      sectionName: mainSec?.name ?? "",
      isMain: true,
      versionNo: mainR?.versionNo ?? null,
      items: mainR?.items ?? [],
    });
    for (const e of extras.data ?? []) {
      const sec = s.sections.find((x) => x.id === e.section_id);
      const sem = s.semesters.find((x) => x.id === sec?.semester_id);
      const r = routines.data?.get(e.section_id);
      out.push({
        key: e.id,
        sectionId: e.section_id,
        semesterLabel: sem?.label ?? "—",
        sectionName: sec?.name ?? "",
        isMain: false,
        extraLabel: e.label as RoutineGroup["extraLabel"],
        versionNo: r?.versionNo ?? null,
        items: r?.items ?? [],
      });
    }
    return out;
  }, [s, sectionId, me, extras.data, routines.data]);

  const activeGroups = useMemo(() => {
    if (view === "main") return groups.filter((x) => x.isMain);
    if (view === "combined") return groups;
    return groups.filter((x) => x.key === view);
  }, [groups, view]);

  const items = useMemo<TaggedItem[]>(() => {
    const t = q.trim().toLowerCase();
    const merged = activeGroups.flatMap((gr) =>
      gr.items.map((i) => ({
        ...i,
        groupKey: gr.key,
        tag: gr.isMain ? "My Main Semester" : `${gr.semesterLabel} · Sec ${gr.sectionName}`,
        extraLabel: gr.extraLabel ? EXTRA_LABELS[gr.extraLabel] : undefined,
      })),
    );
    return merged.filter(
      (i) =>
        (day === "all" || i.day_of_week === Number(day)) &&
        (!t || [i.course_code, i.course_title, i.teacher_name, i.teacher_initials, i.room].some((x) => x?.toLowerCase().includes(t))),
    );
  }, [activeGroups, day, q]);

  const conflicts = useMemo(() => {
    if (view !== "combined") return [];
    const out: { day: number; a: TaggedItem; b: TaggedItem }[] = [];
    const byDay = new Map<number, TaggedItem[]>();
    for (const i of items) {
      if (i.status === "cancelled") continue;
      const arr = byDay.get(i.day_of_week) ?? [];
      arr.push(i);
      byDay.set(i.day_of_week, arr);
    }
    for (const [d, arr] of byDay) {
      for (let x = 0; x < arr.length; x++) {
        for (let y = x + 1; y < arr.length; y++) {
          const a = arr[x];
          const b = arr[y];
          if (a.groupKey !== b.groupKey && rangesOverlap(a.start_time, a.end_time, b.start_time, b.end_time)) {
            out.push({ day: d, a, b });
          }
        }
      }
    }
    return out.sort((p, q2) => p.day - q2.day || toMinutes(p.a.start_time) - toMinutes(q2.a.start_time));
  }, [items, view]);

  if (isLoading) return <Skeleton className="h-40" />;
  if (!sectionId) return <Navigate to="/onboarding" />;

  const loading = routines.isLoading || extras.isLoading;
  const days = (g?.dept?.teaching_days ?? [0, 1, 2, 3, 4]).slice().sort();
  const slots = Array.from(new Set(items.map((i) => `${i.start_time}-${i.end_time}`))).sort((a, b) => toMinutes(a) - toMinutes(b));
  const nothingPublished = activeGroups.every((x) => x.versionNo === null);

  return (
    <div>
      <PageHeader title="Weekly Timetable" subtitle={g ? `${g.dept?.code} · ${g.prog?.name} · ${g.sem?.label} · Section ${g.sec?.name}` : ""} />
      <div className="mb-6 flex flex-wrap gap-3">
        <Select value={view} onValueChange={setView}>
          <SelectTrigger className="w-56" aria-label="Routine view"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="main">Main Semester Only</SelectItem>
            {groups.length > 1 && <SelectItem value="combined">Combined Routine</SelectItem>}
            {groups.filter((x) => !x.isMain).map((x) => (
              <SelectItem key={x.key} value={x.key}>{x.semesterLabel} · Sec {x.sectionName}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={day} onValueChange={setDay}>
          <SelectTrigger className="w-40" aria-label="Day"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All days</SelectItem>
            {days.map((d) => <SelectItem key={d} value={String(d)}>{DAY_NAMES[d]}</SelectItem>)}
          </SelectContent>
        </Select>
        <Input className="max-w-xs" placeholder="Filter by course, teacher or room" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Filter" />
      </div>

      {view === "combined" && conflicts.length > 0 && (
        <div className="mb-6 rounded-xl border border-warning bg-warning/15 p-4">
          <p className="flex items-center gap-2 font-semibold text-warning-foreground">
            <AlertTriangle className="h-4 w-4" /> Time Conflict{conflicts.length > 1 ? "s" : ""} — {conflicts.length} overlap{conflicts.length > 1 ? "s" : ""} between your semesters
          </p>
          <ul className="mt-2 space-y-1 text-sm text-warning-foreground">
            {conflicts.map((c, i) => (
              <li key={i}>
                {DAY_NAMES[c.day]}: <span className="font-medium">{c.a.course_code}</span> ({c.a.tag}) overlaps{" "}
                <span className="font-medium">{c.b.course_code}</span> ({c.b.tag}) · {formatTime(c.a.start_time, fmt)}–{formatTime(c.a.end_time, fmt)} vs {formatTime(c.b.start_time, fmt)}–{formatTime(c.b.end_time, fmt)}
              </li>
            ))}
          </ul>
        </div>
      )}

      {loading ? <Skeleton className="h-80" /> : nothingPublished ? (
        <EmptyState icon={<CalendarOff />} title="Timetable not published yet">Check back once your department publishes it.</EmptyState>
      ) : items.length === 0 ? (
        <EmptyState title="No classes match your filters" />
      ) : (
        <>
          <div className="hidden overflow-x-auto rounded-xl border bg-card shadow-card lg:block">
            <table className="w-full text-sm">
              <thead className="bg-muted">
                <tr>
                  <th className="p-3 text-left font-semibold">Day</th>
                  {slots.map((sl) => { const [a, b] = sl.split("-"); return <th key={sl} className="p-3 text-left font-semibold tabular-nums">{formatTime(a, fmt)}<br /><span className="font-normal text-muted-foreground">{formatTime(b, fmt)}</span></th>; })}
                </tr>
              </thead>
              <tbody>
                {days.filter((d) => day === "all" || Number(day) === d).map((d) => (
                  <tr key={d} className={`border-t ${d === today ? "bg-accent/40" : ""}`}>
                    <th className="p-3 text-left font-display font-semibold">{DAY_SHORT[d]}</th>
                    {slots.map((sl) => {
                      const c = items.filter((i) => i.day_of_week === d && `${i.start_time}-${i.end_time}` === sl);
                      return (
                        <td key={sl} className="p-2 align-top">
                          {c.map((i) => (
                            <div key={`${i.groupKey}-${i.id}`} className={`mb-1 rounded-lg border-l-4 p-2 ${i.status === "cancelled" ? "border-destructive bg-destructive/10 line-through" : i.groupKey === "main" ? "border-cyan bg-secondary" : "border-warning bg-warning/10"}`}>
                              <p className="font-semibold">{i.course_code}</p>
                              <p className="text-xs text-muted-foreground">{i.teacher_initials || i.teacher_name} · {i.room}</p>
                              {(i.teacher_designation || i.teacher_department) && <p className="text-xs text-muted-foreground">{[i.teacher_designation, i.teacher_department].filter(Boolean).join(" · ")}</p>}
                              {i.groupKey !== "main" && <p className="mt-0.5 text-[10px] font-medium text-warning-foreground">{i.tag}{i.extraLabel ? ` · ${i.extraLabel}` : ""}</p>}
                            </div>
                          ))}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="space-y-6 lg:hidden">
            {days.filter((d) => items.some((i) => i.day_of_week === d)).map((d) => (
              <div key={d}>
                <h2 className="mb-2 font-display font-semibold">{DAY_NAMES[d]}{d === today && <span className="ml-2 text-xs text-primary">Today</span>}</h2>
                <div className="space-y-3">
                  {items.filter((i) => i.day_of_week === d).sort((a, b) => toMinutes(a.start_time) - toMinutes(b.start_time)).map((i) => (
                    <ClassCard key={`${i.groupKey}-${i.id}`} item={i} format={fmt} status={i.status === "cancelled" ? "cancelled" : undefined}
                      semesterTag={view !== "main" ? i.tag : undefined} extraLabel={i.extraLabel} />
                  ))}
                </div>
              </div>
            ))}
          </div>
          <p className="mt-4 text-xs text-muted-foreground">
            {activeGroups.map((x) => `${x.isMain ? "Main" : x.semesterLabel} v${x.versionNo ?? "—"}`).join(" · ")}
          </p>
        </>
      )}
    </div>
  );
}

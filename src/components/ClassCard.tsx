import { MapPin, User2 } from "lucide-react";
import type { SnapshotItem } from "@/lib/data";
import { formatTime, type ClassStatus } from "@/lib/time";
import { Badge } from "@/components/ui/badge";

const statusStyle: Record<ClassStatus, string> = {
  upcoming: "bg-accent text-accent-foreground",
  ongoing: "bg-success text-success-foreground",
  completed: "bg-muted text-muted-foreground",
  cancelled: "bg-destructive text-destructive-foreground",
};
const statusLabel: Record<ClassStatus, string> = {
  upcoming: "Upcoming", ongoing: "Ongoing", completed: "Completed", cancelled: "Cancelled",
};

export function ClassCard({
  item, status, format, highlight, note, semesterTag, extraLabel,
}: { item: SnapshotItem; status?: ClassStatus; format: "12h" | "24h"; highlight?: boolean; note?: string; semesterTag?: string; extraLabel?: string }) {
  return (
    <article
      className={`relative overflow-hidden rounded-xl border bg-card p-4 shadow-card transition ${
        highlight ? "ring-2 ring-ring" : ""
      } ${status === "completed" ? "opacity-70" : ""}`}
    >
      <div className={`absolute inset-y-0 left-0 w-1 ${status === "ongoing" ? "bg-success" : status === "cancelled" ? "bg-destructive" : "bg-cyan"}`} />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-display text-xs font-semibold uppercase tracking-wider text-primary">{item.course_code}</p>
          <h3 className={`mt-0.5 text-base font-semibold leading-snug ${status === "cancelled" ? "line-through" : ""}`}>{item.course_title}</h3>
          {(semesterTag || extraLabel) && (
            <p className="mt-1 flex flex-wrap gap-1.5">
              {semesterTag && <Badge variant="secondary" className="text-[10px]">{semesterTag}</Badge>}
              {extraLabel && <Badge variant="outline" className="text-[10px]">{extraLabel}</Badge>}
            </p>
          )}
        </div>
        {status && <Badge className={`${statusStyle[status]} shrink-0 border-0`}>{statusLabel[status]}</Badge>}
      </div>
      <p className="mt-3 font-display text-lg font-semibold tabular-nums">
        {formatTime(item.start_time, format)} <span className="text-muted-foreground">–</span> {formatTime(item.end_time, format)}
      </p>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
        <span className="flex items-start gap-1.5"><User2 className="h-4 w-4 shrink-0" /><span>{item.teacher_name || "Teacher TBA"}{(item.teacher_designation || item.teacher_department) && <span className="block text-xs">{[item.teacher_designation, item.teacher_department].filter(Boolean).join(" · ")}</span>}</span></span>
        <span className="flex items-center gap-1.5"><MapPin className="h-4 w-4" />Room {item.room || "TBA"}</span>
      </div>
      {(note || item.notes) && <p className="mt-2 rounded-md bg-muted px-2.5 py-1.5 text-xs text-muted-foreground">{note || item.notes}</p>}
    </article>
  );
}

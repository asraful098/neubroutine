export const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export type ClassStatus = "upcoming" | "ongoing" | "completed" | "cancelled";

/** Current day index (0=Sun) and minutes since midnight in a given IANA time zone. */
export function nowInZone(timeZone: string, date: Date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const day = DAY_SHORT.indexOf(get("weekday"));
  const minutes = Number(get("hour")) * 60 + Number(get("minute"));
  return { day, minutes };
}

export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + (m || 0);
}

export function classStatus(
  start: string,
  end: string,
  nowMinutes: number,
  cancelled = false,
): ClassStatus {
  if (cancelled) return "cancelled";
  const s = toMinutes(start);
  const e = toMinutes(end);
  if (nowMinutes < s) return "upcoming";
  if (nowMinutes < e) return "ongoing";
  return "completed";
}

export function formatTime(hhmm: string, format: "12h" | "24h" = "12h"): string {
  const [h, m] = hhmm.split(":").map(Number);
  const mm = String(m || 0).padStart(2, "0");
  if (format === "24h") return `${String(h).padStart(2, "0")}:${mm}`;
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mm} ${suffix}`;
}

export function formatDuration(mins: number): string {
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

export function rangesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string) {
  return toMinutes(aStart) < toMinutes(bEnd) && toMinutes(bStart) < toMinutes(aEnd);
}

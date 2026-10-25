import { DAY_NAMES, DAY_SHORT, toMinutes } from "./time";

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some((x) => x.trim() !== "")) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some((x) => x.trim() !== "")) rows.push(row);
  return rows;
}

export function toCsv(rows: (string | number | null | undefined)[][]): string {
  return rows
    .map((r) => r.map((v) => {
      const s = v == null ? "" : String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    }).join(","))
    .join("\n");
}

export const ROUTINE_CSV_FIELDS = ["day", "start_time", "end_time", "course_code", "teacher", "room", "notes"] as const;
export type RoutineField = (typeof ROUTINE_CSV_FIELDS)[number];

export function parseDay(v: string): number | null {
  const s = v.trim().toLowerCase();
  if (!s) return null;
  const i = DAY_NAMES.findIndex((d) => d.toLowerCase() === s);
  if (i >= 0) return i;
  const j = DAY_SHORT.findIndex((d) => d.toLowerCase() === s.slice(0, 3));
  return j >= 0 ? j : null;
}

export function normalizeTime(v: string): string | null {
  const s = v.trim().toUpperCase();
  const m = s.match(/^(\d{1,2})[:.](\d{2})\s*(AM|PM)?$/);
  if (!m) return null;
  let h = Number(m[1]);
  const min = Number(m[2]);
  if (min > 59) return null;
  if (m[3]) {
    if (h < 1 || h > 12) return null;
    if (m[3] === "PM" && h !== 12) h += 12;
    if (m[3] === "AM" && h === 12) h = 0;
  } else if (h > 23) return null;
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

export type ValidatedRow = {
  line: number;
  day: number | null;
  start: string | null;
  end: string | null;
  courseCode: string;
  courseId: string | null;
  teacher: string;
  teacherId: string | null;
  room: string;
  notes: string;
  errors: string[];
};

export function validateRoutineRows(
  rows: string[][],
  mapping: Record<RoutineField, number>,
  courses: { id: string; code: string }[],
  teachers: { id: string; name: string; initials: string | null }[],
): ValidatedRow[] {
  const get = (r: string[], f: RoutineField) => (mapping[f] >= 0 ? (r[mapping[f]] ?? "").trim() : "");
  return rows.map((r, idx) => {
    const errors: string[] = [];
    const day = parseDay(get(r, "day"));
    if (day === null) errors.push("Invalid day");
    const start = normalizeTime(get(r, "start_time"));
    const end = normalizeTime(get(r, "end_time"));
    if (!start) errors.push("Invalid start time");
    if (!end) errors.push("Invalid end time");
    if (start && end && toMinutes(end) <= toMinutes(start)) errors.push("End must be after start");
    const courseCode = get(r, "course_code");
    const course = courses.find((c) => c.code.toLowerCase() === courseCode.toLowerCase());
    if (!course) errors.push(`Unknown course "${courseCode}"`);
    const teacher = get(r, "teacher");
    const t = teacher
      ? teachers.find((x) => x.name.toLowerCase() === teacher.toLowerCase() || (x.initials ?? "").toLowerCase() === teacher.toLowerCase())
      : undefined;
    if (teacher && !t) errors.push(`Unknown teacher "${teacher}"`);
    const room = get(r, "room");
    if (!room) errors.push("Missing room");
    return {
      line: idx + 2, day, start, end, courseCode, courseId: course?.id ?? null,
      teacher, teacherId: t?.id ?? null, room, notes: get(r, "notes"), errors,
    };
  });
}

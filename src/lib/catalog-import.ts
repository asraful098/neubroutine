import Papa from "papaparse";
import { toCsv } from "./csv";

export const DESIGNATIONS = ["Professor", "Associate Professor", "Assistant Professor", "Senior Lecturer", "Lecturer", "Assistant Lecturer", "Other"] as const;

export const COURSE_IMPORT_COLUMNS = ["course_code", "course_title", "credit", "department", "semester", "program"] as const;
export const TEACHER_IMPORT_COLUMNS = ["teacher_name", "email", "department", "designation", "phone"] as const;

export const COURSE_TEMPLATE = toCsv([
  [...COURSE_IMPORT_COLUMNS],
  ["CSE 1101", "Structured Programming", 3, "CSE", "1st", "B.Sc. in CSE"],
]);
export const TEACHER_TEMPLATE = toCsv([
  [...TEACHER_IMPORT_COLUMNS],
  ["Dr. Rahim Uddin", "rahim@neub.edu.bd", "CSE", "Assistant Professor", "01700000000"],
]);

export const MAX_IMPORT_ROWS = 1000;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const norm = (s: string | null | undefined) => (s ?? "").trim().toLowerCase().replace(/\s+/g, " ");

type Dept = { id: string; code: string; name: string };
type Prog = { id: string; department_id: string; name: string; code: string | null };
type Sem = { id: string; program_id: string; label: string };

export type Status = "valid" | "duplicate" | "error";

/** Splits CSV text into header-keyed records; throws a friendly error for bad files. */
export function readCsv(text: string, required: readonly string[]) {
  const parsed = Papa.parse<string[]>(text.replace(/^\uFEFF/, ""), { skipEmptyLines: "greedy", delimiter: "," });
  if (parsed.errors.length) throw new Error("The CSV has broken quotes or formatting. Please export it again as CSV.");
  const grid = parsed.data;
  if (grid.length < 2) throw new Error("The file has no data rows.");
  const first = grid[0];
  if (!first) throw new Error("The file has no header.");
  const header = first.map((h) => norm(h).replace(/ /g, "_"));
  if (new Set(header).size !== header.length) throw new Error("The CSV has duplicate column headings.");
  const missing = required.filter((c) => !header.includes(c));
  if (missing.length) throw new Error(`Missing column(s): ${missing.join(", ")}`);
  if (grid.length - 1 > MAX_IMPORT_ROWS) throw new Error(`Too many rows (max ${MAX_IMPORT_ROWS}).`);
  return grid.slice(1).map((r, i) => ({
    line: i + 2,
    get: (c: string) => { const k = header.indexOf(c); return k >= 0 ? (r[k] ?? "").trim() : ""; },
  }));
}

export function findDept(depts: Dept[], v: string) {
  const s = norm(v);
  return depts.find((d) => norm(d.code) === s || norm(d.name) === s);
}

export type CourseRow = {
  line: number; code: string; title: string; credit: string; department: string; program: string; semester: string;
  status: Status; errors: string[];
  insert?: { department_id: string; program_id: string; semester_id: string; code: string; title: string; credits: number; course_type: string };
};

export function validateCourseImport(
  text: string, depts: Dept[], progs: Prog[], sems: Sem[],
  existing: { department_id: string; program_id: string | null; semester_id: string | null; code: string }[],
): CourseRow[] {
  const rows = readCsv(text, ["course_code", "course_title", "credit", "department", "semester", "program"]);
  const key = (d: string, p: string | null, s: string | null, c: string) => `${d}|${p}|${s}|${c.toUpperCase()}`;
  const taken = new Set(existing.map((c) => key(c.department_id, c.program_id, c.semester_id, c.code)));
  const seen = new Set<string>();
  return rows.map((r) => {
    const errors: string[] = [];
    const code = r.get("course_code").toUpperCase().replace(/\s+/g, " ");
    const title = r.get("course_title");
    const credit = r.get("credit");
    const out = { line: r.line, code, title, credit, department: r.get("department"), program: r.get("program"), semester: r.get("semester") };
    if (!code) errors.push("Course code is required");
    else if (code.length > 20 || !/^[A-Z0-9 -]+$/.test(code)) errors.push("Course code may use letters, numbers, spaces and dashes (max 20)");
    if (!title) errors.push("Course title is required");
    else if (title.length > 150) errors.push("Course title is too long");
    const credits = Number(credit);
    if (!credit || !Number.isFinite(credits) || credits <= 0 || credits > 12) errors.push("Credit must be a number between 0 and 12");
    const d = out.department ? findDept(depts, out.department) : undefined;
    if (!out.department) errors.push("Department is required");
    else if (!d) errors.push(`Unknown or not permitted department "${out.department}"`);
    const p = d && out.program ? progs.find((x) => x.department_id === d.id && (norm(x.name) === norm(out.program) || norm(x.code) === norm(out.program))) : undefined;
    if (!out.program) errors.push("Program is required");
    else if (d && !p) errors.push(`Program "${out.program}" not found in ${d.code}`);
    const s = p && out.semester ? sems.find((x) => x.program_id === p.id && norm(x.label) === norm(out.semester)) : undefined;
    if (!out.semester) errors.push("Semester is required");
    else if (p && !s) errors.push(`Semester "${out.semester}" not found in ${p.name}`);
    if (errors.length || !d || !p || !s) return { ...out, status: "error" as const, errors };
    const k = key(d.id, p.id, s.id, code);
    if (seen.has(k)) return { ...out, status: "error" as const, errors: ["Duplicate course code in this file"] };
    seen.add(k);
    if (taken.has(k)) return { ...out, status: "duplicate" as const, errors: ["Course already exists — will be skipped"] };
    return { ...out, status: "valid" as const, errors: [], insert: { department_id: d.id, program_id: p.id, semester_id: s.id, code, title, credits, course_type: "theory" } };
  });
}

export type TeacherRow = {
  line: number; name: string; email: string; department: string; designation: string; phone: string;
  status: Status; errors: string[];
  insert?: { name: string; email: string | null; department_id: string; designation: string; phone: string | null };
};

export function normalizeDesignation(v: string) {
  const s = v.trim().replace(/\s+/g, " ");
  return DESIGNATIONS.find((d) => d.toLowerCase() === s.toLowerCase()) ?? s;
}

export function validateTeacherImport(text: string, depts: Dept[], existingEmails: string[]): TeacherRow[] {
  const rows = readCsv(text, ["teacher_name", "email", "department", "designation"]);
  const taken = new Set(existingEmails.map(norm));
  const seen = new Set<string>();
  return rows.map((r) => {
    const errors: string[] = [];
    const out = { line: r.line, name: r.get("teacher_name"), email: r.get("email").toLowerCase(), department: r.get("department"), designation: normalizeDesignation(r.get("designation")), phone: r.get("phone") };
    if (!out.name) errors.push("Teacher name is required");
    else if (out.name.length > 120) errors.push("Teacher name is too long");
    if (out.email && !EMAIL.test(out.email)) errors.push(`Invalid email "${out.email}"`);
    const d = out.department ? findDept(depts, out.department) : undefined;
    if (!out.department) errors.push("Department is required");
    else if (!d) errors.push(`Unknown or not permitted department "${out.department}"`);
    if (!out.designation) errors.push("Designation is required");
    else if (out.designation.length > 60) errors.push("Designation is too long");
    if (out.phone && !/^\+?[0-9 ()-]{6,20}$/.test(out.phone)) errors.push(`Invalid phone "${out.phone}"`);
    if (errors.length || !d) return { ...out, status: "error" as const, errors };
    if (out.email && seen.has(out.email)) return { ...out, status: "error" as const, errors: ["Duplicate email in this file"] };
    if (out.email) seen.add(out.email);
    if (out.email && taken.has(out.email)) return { ...out, status: "duplicate" as const, errors: ["A teacher with this email already exists — will be skipped"] };
    return { ...out, status: "valid" as const, errors: [], insert: { name: out.name, email: out.email || null, department_id: d.id, designation: out.designation, phone: out.phone || null } };
  });
}

export function downloadText(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  URL.revokeObjectURL(url);
}

export const COURSE_TYPES = ["theory", "lab", "project"] as const;

export type CourseForm = {
  programId: string; semesterId: string; code: string; title: string; credits: string;
  type: (typeof COURSE_TYPES)[number];
};

export function validateCourseForm(f: CourseForm):
  { ok: true; code: string; credits: number } | { ok: false; error: string } {
  if (!f.programId) return { ok: false, error: "Select a program" };
  if (!f.semesterId) return { ok: false, error: "Select a semester" };
  const code = f.code.trim().toUpperCase().replace(/\s+/g, " ");
  if (!code) return { ok: false, error: "Course code is required" };
  if (code.length > 20 || !/^[A-Z0-9 -]+$/.test(code)) return { ok: false, error: "Course code may use letters, numbers, spaces and dashes (max 20)" };
  const title = f.title.trim();
  if (!title) return { ok: false, error: "Course title is required" };
  if (title.length > 150) return { ok: false, error: "Course title is too long" };
  const credits = Number(f.credits);
  if (f.credits.trim() === "" || !Number.isFinite(credits) || credits <= 0 || credits > 12) return { ok: false, error: "Credit hours must be between 0 and 12" };
  if (!COURSE_TYPES.includes(f.type)) return { ok: false, error: "Select a course type" };
  return { ok: true, code, credits };
}

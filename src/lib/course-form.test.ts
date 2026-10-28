import { describe, expect, it } from "vitest";
import { validateCourseForm } from "./course-form";

const base = { programId: "p", semesterId: "s", code: "cse 1101", title: "Programming", credits: "3", type: "theory" as const };

describe("validateCourseForm", () => {
  it("requires a semester", () => {
    expect(validateCourseForm({ ...base, semesterId: "" }).ok).toBe(false);
  });
  it("requires a program", () => {
    expect(validateCourseForm({ ...base, programId: "" }).ok).toBe(false);
  });
  it("requires credit hours", () => {
    expect(validateCourseForm({ ...base, credits: "" }).ok).toBe(false);
  });
  it("uppercases the course code", () => {
    const r = validateCourseForm(base);
    expect(r.ok && r.code).toBe("CSE 1101");
  });
});

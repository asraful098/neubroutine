import { describe, expect, it } from "vitest";
import { validateCourseImport, validateTeacherImport, readCsv, normalizeDesignation } from "./catalog-import";

const depts = [{ id: "d1", code: "CSE", name: "Computer Science and Engineering" }];
const progs = [{ id: "p1", department_id: "d1", name: "B.Sc. in CSE", code: "BSCSE" }];
const sems = [{ id: "s1", program_id: "p1", label: "1st" }];

describe("course csv import", () => {
  const head = "course_code,course_title,credit,department,semester,program\n";
  it("accepts a valid row and maps names to ids", () => {
    const [r] = validateCourseImport(head + "cse 1101,Structured Programming,3,CSE,1st,B.Sc. in CSE", depts, progs, sems, []);
    expect(r?.status).toBe("valid");
    expect(r?.insert).toMatchObject({ code: "CSE 1101", department_id: "d1", program_id: "p1", semester_id: "s1", credits: 3 });
  });
  it("skips existing course codes and flags duplicates inside the file", () => {
    const rows = validateCourseImport(head + "CSE 1101,A,3,CSE,1st,BSCSE\nCSE 1102,B,3,CSE,1st,BSCSE\nCSE 1102,B,3,CSE,1st,BSCSE", depts, progs, sems,
      [{ department_id: "d1", program_id: "p1", semester_id: "s1", code: "CSE 1101" }]);
    expect(rows.map((r) => r.status)).toEqual(["duplicate", "valid", "error"]);
  });
  it("reports missing fields and unknown departments", () => {
    const [r] = validateCourseImport(head + ",,abc,EEE,1st,X", depts, progs, sems, []);
    expect(r?.errors).toContain("Course code is required");
    expect(r?.errors).toContain("Credit must be a number between 0 and 12");
    expect(r?.errors).toContain('Unknown or not permitted department "EEE"');
  });
  it("rejects files missing required columns", () => {
    expect(() => readCsv("course_code\nX", ["course_code", "credit"])).toThrow("Missing column(s): credit");
  });
  it("rejects malformed CSV quotes", () => {
    expect(() => readCsv('course_code,credit\n"unclosed,3', ["course_code", "credit"])).toThrow("broken quotes");
  });
});

describe("teacher csv import", () => {
  const head = "teacher_name,email,department,designation,phone\n";
  it("accepts a blank email and stores it as null", () => {
    const rows = validateTeacherImport(head + "Dr. John Doe,,CSE,Professor,01700000000\nDr. Jane Doe,,CSE,Lecturer,01700000001", depts, []);
    expect(rows.map((row) => row.status)).toEqual(["valid", "valid"]);
    expect(rows[0]?.insert).toMatchObject({ name: "Dr. John Doe", email: null, department_id: "d1", designation: "Professor", phone: "01700000000" });
    expect(rows[1]?.insert?.email).toBeNull();
  });
  it("validates email format and detects duplicate emails", () => {
    const rows = validateTeacherImport(head + "A,bad-email,CSE,Lecturer,\nB,b@neub.edu.bd,CSE,lecturer,\nC,B@neub.edu.bd,CSE,Lecturer,\nD,d@neub.edu.bd,CSE,Professor,", depts, ["d@neub.edu.bd"]);
    expect(rows[0]?.errors).toContain('Invalid email "bad-email"');
    expect(rows[1]?.insert?.designation).toBe("Lecturer");
    expect(rows[2]?.errors).toContain("Duplicate email in this file");
    expect(rows[3]?.status).toBe("duplicate");
  });
  it("keeps custom designations", () => {
    expect(normalizeDesignation("Adjunct Faculty")).toBe("Adjunct Faculty");
  });
});

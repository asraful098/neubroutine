import { describe, expect, it } from "vitest";
import { classStatus, formatTime, nowInZone, rangesOverlap } from "@/lib/time";
import { normalizeTime, parseCsv, parseDay, validateRoutineRows } from "@/lib/csv";

describe("class status", () => {
  it("is upcoming before start, ongoing during, completed after", () => {
    expect(classStatus("09:00", "10:00", 8 * 60 + 59)).toBe("upcoming");
    expect(classStatus("09:00", "10:00", 9 * 60 + 30)).toBe("ongoing");
    expect(classStatus("09:00", "10:00", 10 * 60)).toBe("completed");
    expect(classStatus("09:00", "10:00", 9 * 60, true)).toBe("cancelled");
  });
});

describe("time zone", () => {
  it("uses Asia/Dhaka (UTC+6)", () => {
    // 2026-10-25 21:28 UTC is Monday 03:28 in Dhaka
    const r = nowInZone("Asia/Dhaka", new Date("2026-10-25T21:28:00Z"));
    expect(r.day).toBe(1);
    expect(r.minutes).toBe(3 * 60 + 28);
  });
  it("formats 12h", () => {
    expect(formatTime("13:05")).toBe("1:05 PM");
    expect(formatTime("00:30")).toBe("12:30 AM");
  });
});

describe("overlap", () => {
  it("detects overlapping and adjacent ranges", () => {
    expect(rangesOverlap("09:00", "10:00", "09:30", "11:00")).toBe(true);
    expect(rangesOverlap("09:00", "10:00", "10:00", "11:00")).toBe(false);
  });
});

describe("csv import", () => {
  it("parses quoted cells", () => {
    expect(parseCsv('a,"b,c"\n1,2')).toEqual([["a", "b,c"], ["1", "2"]]);
  });
  it("parses days and times", () => {
    expect(parseDay("Sun")).toBe(0);
    expect(parseDay("thursday")).toBe(4);
    expect(normalizeTime("2:30 PM")).toBe("14:30");
    expect(normalizeTime("25:00")).toBeNull();
  });
  it("reports invalid rows", () => {
    const rows = validateRoutineRows(
      [["Sun", "10:00", "09:00", "XYZ", "", ""]],
      { day: 0, start_time: 1, end_time: 2, course_code: 3, teacher: 4, room: 5, notes: -1 },
      [{ id: "1", code: "CSE101" }],
      [],
    );
    expect(rows[0].errors).toContain("End must be after start");
    expect(rows[0].errors).toContain('Unknown course "XYZ"');
    expect(rows[0].errors).toContain("Missing room");
  });
});

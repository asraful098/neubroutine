import { describe, expect, it } from "vitest";
import { validateAnnouncementImage, matchesImageSignature } from "./announcement-image-rules";

describe("announcement image rules", () => {
  it.each(["image/jpeg", "image/png", "image/webp"])("accepts %s", (type) => {
    expect(validateAnnouncementImage({ type, size: 1024 })).toBeNull();
  });
  it("allows exactly 5 MB and rejects larger files", () => {
    expect(validateAnnouncementImage({ type: "image/jpeg", size: 5 * 1024 * 1024 })).toBeNull();
    expect(validateAnnouncementImage({ type: "image/jpeg", size: 5 * 1024 * 1024 + 1 })).not.toBeNull();
  });
  it("rejects non-image formats and empty files", () => {
    expect(validateAnnouncementImage({ type: "image/svg+xml", size: 100 })).not.toBeNull();
    expect(validateAnnouncementImage({ type: "image/png", size: 0 })).not.toBeNull();
  });
  it("rejects forged MIME types", () => {
    expect(matchesImageSignature(new Uint8Array([60, 104, 116, 109, 108]), "image/jpeg")).toBe(false);
    expect(matchesImageSignature(new Uint8Array([255, 216, 255, 224]), "image/jpeg")).toBe(true);
  });
});
import { describe, expect, it } from "vitest";
import { DONATION_AMOUNTS, SUPPORT_PAYMENT_NUMBER, parseCustomDonationAmount } from "./donation";

describe("manual contribution amounts", () => {
  it("keeps the four requested preset amounts", () => {
    expect(DONATION_AMOUNTS).toEqual([100, 200, 300, 500]);
  });

  it("uses the supplied payment number for both manual methods", () => {
    expect(SUPPORT_PAYMENT_NUMBER).toBe("01647089257");
  });

  it("accepts positive whole-number custom amounts", () => {
    expect(parseCustomDonationAmount("1")).toBe(1);
    expect(parseCustomDonationAmount("250")).toBe(250);
    expect(parseCustomDonationAmount(" 1200 ")).toBe(1200);
  });

  it("rejects blank, zero, negative, decimal, non-numeric, and unsafe amounts", () => {
    for (const value of ["", "   ", "0", "-1", "12.5", "one hundred", "9007199254740992"]) {
      expect(parseCustomDonationAmount(value)).toBeNull();
    }
  });
});
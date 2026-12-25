import { describe, expect, it } from "vitest";
import { composeDate, missingRequiredFields } from "../personnel-form";

describe("new personnel form", () => {
  it("requires name, phone, and a real start date", () => {
    expect(missingRequiredFields({ fullName: "", phone: "", startDate: null })).toEqual([
      "שם מלא",
      "טלפון",
      "תאריך תחילת עבודה",
    ]);
    expect(composeDate("31", "2", "2026")).toBeNull();
    expect(composeDate("20", "12", "2026")).toBe("2026-12-20");
  });
});

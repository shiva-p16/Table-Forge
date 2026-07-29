import { describe, expect, it } from "vitest";
import catalog from "./catalog.json";

describe("semester catalogue coverage", () => {
  it("keeps all BITS, GS, and HSS courses from the timetable", () => {
    const humanitiesAndBits = catalog.filter((course) => /^(BITS|GS|HSS) /.test(course.code));

    expect(humanitiesAndBits).toHaveLength(79);
    expect(humanitiesAndBits.map((course) => course.code)).toContain("BITS F385");
    expect(humanitiesAndBits.map((course) => course.code)).toContain("GS F322");
    expect(humanitiesAndBits.map((course) => course.code)).toContain("HSS F391");
  });
});

import { describe, expect, it } from "vitest";
import { classConflicts, examAlerts, offeringGroups, selectedOfferings } from "./timetable";

const course = (code, exam = {}) => ({ code, title: code, components: [], exam });

describe("timetable logic", () => {
  it("detects partial class overlaps but not adjacent slots", () => {
    const a = { course: course("CS F213"), day: "Monday", start: 480, end: 530 };
    const b = { course: course("MATH F211"), day: "Monday", start: 520, end: 570 };
    const c = { course: course("BITS F113"), day: "Monday", start: 570, end: 620 };
    expect(classConflicts([a, b, c])).toHaveLength(1);
  });
  it("sorts multiple conflicts by the day stored on each meeting", () => {
    const mondayA = { course: course("CS F213"), day: "Monday", start: 480, end: 530 };
    const mondayB = { course: course("MATH F211"), day: "Monday", start: 500, end: 550 };
    const tuesdayA = { course: course("BITS F113"), day: "Tuesday", start: 480, end: 530 };
    const tuesdayB = { course: course("HSS F111"), day: "Tuesday", start: 500, end: 550 };
    expect(classConflicts([tuesdayA, tuesdayB, mondayA, mondayB]).map(({ a }) => a.day)).toEqual(["Monday", "Tuesday"]);
  });
  it("merges two meetings belonging to a repeated component section", () => {
    const subject = course("CS F213");
    subject.components = [{ component: "P", section: "1", meetings: [{ day: "Monday", start: 480, end: 530 }] }, { component: "P", section: "1", meetings: [{ day: "Wednesday", start: 480, end: 530 }] }];
    expect(offeringGroups(subject)[0].meetings).toHaveLength(2);
    expect(selectedOfferings([subject], [{ code: subject.code, offeringKeys: ["P:1"] }])).toHaveLength(2);
  });
  it("keeps the available instructor names with a grouped offering", () => {
    const subject = course("CS F213");
    subject.components = [
      { component: "L", section: "1", instructor: "A. Professor", meetings: [] },
      { component: "L", section: "1", instructor: "B. Professor", meetings: [] },
    ];
    expect(offeringGroups(subject)[0].instructors).toEqual(["A. Professor", "B. Professor"]);
  });
  it("classifies exact midsem overlap as a conflict and same-day non-overlap as a warning", () => {
    const first = course("CS F213", { midsem: { date: "2026-10-05", time: { start: 600, end: 690 } }, comprehensive: null });
    const overlapping = course("MATH F211", { midsem: { date: "2026-10-05", time: { start: 650, end: 740 } }, comprehensive: null });
    const separate = course("BITS F113", { midsem: { date: "2026-10-05", time: { start: 800, end: 890 } }, comprehensive: null });
    expect(examAlerts([first, overlapping, separate]).map(({ severity }) => severity)).toEqual(["conflict", "warning", "warning"]);
  });
});

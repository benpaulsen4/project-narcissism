import { describe, expect, it } from "vitest";
import {
  CAREER_START,
  careerYears,
  statusLine,
  statusWord,
} from "../src/lib/dates";

describe("careerYears", () => {
  it("counts from CAREER_START", () => {
    expect(CAREER_START).toBe(2020);
    expect(careerYears(new Date("2026-08-16T00:00:00Z"))).toBe(6);
  });

  it("advances with the year", () => {
    expect(careerYears(new Date("2027-01-01T00:00:00Z"))).toBe(7);
  });

  it("derives the year in Brisbane, not in UTC", () => {
    expect(careerYears(new Date("2026-12-31T20:00:00Z"))).toBe(
      2027 - CAREER_START,
    );
    expect(careerYears(new Date("2026-12-31T13:00:00Z"))).toBe(
      2026 - CAREER_START,
    );
  });
});

describe("statusWord", () => {
  it.each([
    ["2026-08-17T00:00:00+10:00", "sleeping"],
    ["2026-08-17T06:59:00+10:00", "sleeping"],
    ["2026-08-17T07:00:00+10:00", "waking up"],
    ["2026-08-17T07:59:00+10:00", "waking up"],
    ["2026-08-17T08:00:00+10:00", "working"],
    ["2026-08-17T16:59:00+10:00", "working"],
    ["2026-08-15T08:00:00+10:00", "project-ing"],
    ["2026-08-15T16:59:00+10:00", "project-ing"],
    ["2026-08-17T17:00:00+10:00", "cooking"],
    ["2026-08-15T17:00:00+10:00", "cooking"],
    ["2026-08-17T18:59:00+10:00", "cooking"],
    ["2026-08-17T19:00:00+10:00", "project-ing"],
    ["2026-08-15T19:00:00+10:00", "relaxing"],
    ["2026-08-17T21:59:00+10:00", "project-ing"],
    ["2026-08-15T21:59:00+10:00", "relaxing"],
    ["2026-08-17T22:00:00+10:00", "fiddling with the homelab"],
    ["2026-08-15T23:59:00+10:00", "fiddling with the homelab"],
    // Sunday in UTC, already Monday morning in Brisbane.
    ["2026-08-16T22:00:00Z", "working"],
  ])("at %s says %s", (iso, word) => {
    expect(statusWord(new Date(iso))).toBe(word);
  });
});

describe("statusLine", () => {
  it("drops the city from the short status line", () => {
    const noon = new Date("2026-07-06T02:00:00Z"); // Monday 12:00 in Brisbane
    expect(statusLine(false, noon)).toBe("brisbane · currently working");
    expect(statusLine(true, noon)).toBe("currently working");
  });
});

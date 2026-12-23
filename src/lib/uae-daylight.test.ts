import { describe, expect, it } from "vitest";
import { isUaeDaytime } from "./uae-daylight";

describe("isUaeDaytime", () => {
  it.each([
    ["2026-01-01T01:59:00Z", false], // 5:59 am
    ["2026-01-01T02:00:00Z", true], // 6:00 am
    ["2026-01-01T13:59:00Z", true], // 5:59 pm
    ["2026-01-01T14:00:00Z", false], // 6:00 pm
    ["2026-01-01T21:00:00Z", false], // 1:00 am the next day
  ])("%s -> %s", (time, expected) => {
    expect(isUaeDaytime(new Date(time))).toBe(expected);
  });
});

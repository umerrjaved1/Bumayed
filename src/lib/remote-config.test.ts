import { describe, expect, it } from "vitest";
import { remoteConfigFlagOn } from "./remote-config";

describe("ad approval remote config flag", () => {
  it("requires approval when the parameter is missing or on", () => {
    expect(remoteConfigFlagOn(undefined)).toBe(true);
    expect(remoteConfigFlagOn(null)).toBe(true);
    expect(remoteConfigFlagOn("")).toBe(true);
    expect(remoteConfigFlagOn("on")).toBe(true);
    expect(remoteConfigFlagOn("TRUE")).toBe(true);
    expect(remoteConfigFlagOn("yes")).toBe(true);
  });

  it("publishes immediately when the parameter is off", () => {
    expect(remoteConfigFlagOn("off")).toBe(false);
    expect(remoteConfigFlagOn("false")).toBe(false);
    expect(remoteConfigFlagOn("0")).toBe(false);
    expect(remoteConfigFlagOn("no")).toBe(false);
  });
});

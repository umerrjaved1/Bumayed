import { describe, expect, it } from "vitest";
import {
  boostStart,
  boostTier,
  isBoostType,
  planBoostedPage,
  rankBoosted,
} from "./boosts";

const NOW = new Date("2026-12-01T12:00:00Z");
const future = (days: number) => new Date(NOW.getTime() + days * 86_400_000);

describe("boostTier", () => {
  it("is 0 with no boosts", () => {
    expect(boostTier([], NOW)).toBe(0);
  });

  it("takes the best running boost", () => {
    expect(
      boostTier(
        [
          { type: "URGENT", status: "ACTIVE", endsAt: future(2) },
          { type: "PREMIUM", status: "ACTIVE", endsAt: future(5) },
          { type: "FEATURED", status: "ACTIVE", endsAt: future(1) },
        ],
        NOW,
      ),
    ).toBe(3);
  });

  it("ignores expired, cancelled and unknown boosts", () => {
    expect(
      boostTier(
        [
          { type: "PREMIUM", status: "ACTIVE", endsAt: future(-1) },
          { type: "PREMIUM", status: "CANCELLED", endsAt: future(5) },
          { type: "BANNER", status: "ACTIVE", endsAt: future(5) },
          { type: "URGENT", status: "ACTIVE", endsAt: future(1) },
        ],
        NOW,
      ),
    ).toBe(1);
  });

  it("treats a boost ending exactly now as over", () => {
    expect(boostTier([{ type: "FEATURED", status: "ACTIVE", endsAt: NOW }], NOW)).toBe(0);
  });
});

describe("rankBoosted", () => {
  it("puts higher tiers first, then newest first", () => {
    const rows = [
      { id: "a", tier: 1, createdAt: new Date("2026-11-30") },
      { id: "b", tier: 3, createdAt: new Date("2026-11-01") },
      { id: "c", tier: 2, createdAt: new Date("2026-11-29") },
      { id: "d", tier: 2, createdAt: new Date("2026-11-30") },
    ];
    expect(rankBoosted(rows).map((r) => r.id)).toEqual(["b", "d", "c", "a"]);
  });

  it("does not change the input array", () => {
    const rows = [
      { id: "a", tier: 1, createdAt: new Date("2026-11-30") },
      { id: "b", tier: 3, createdAt: new Date("2026-11-01") },
    ];
    rankBoosted(rows);
    expect(rows.map((r) => r.id)).toEqual(["a", "b"]);
  });
});

describe("planBoostedPage", () => {
  const size = 12;

  it("fills page 1 with boosted ads, then regular ones", () => {
    expect(planBoostedPage({ boostedCount: 5, page: 1, pageSize: size })).toEqual({
      boostedStart: 0,
      boostedEnd: 5,
      regularSkip: 0,
      regularTake: 7,
    });
  });

  it("continues with regular ads on the next page without repeating any", () => {
    expect(planBoostedPage({ boostedCount: 5, page: 2, pageSize: size })).toEqual({
      boostedStart: 5,
      boostedEnd: 5,
      regularSkip: 7,
      regularTake: 12,
    });
  });

  it("spreads many boosted ads over several pages", () => {
    expect(planBoostedPage({ boostedCount: 20, page: 1, pageSize: size })).toMatchObject({
      boostedStart: 0,
      boostedEnd: 12,
      regularTake: 0,
    });
    expect(planBoostedPage({ boostedCount: 20, page: 2, pageSize: size })).toEqual({
      boostedStart: 12,
      boostedEnd: 20,
      regularSkip: 0,
      regularTake: 4,
    });
  });

  it("handles no boosted ads", () => {
    expect(planBoostedPage({ boostedCount: 0, page: 3, pageSize: size })).toEqual({
      boostedStart: 0,
      boostedEnd: 0,
      regularSkip: 24,
      regularTake: 12,
    });
  });

  it("covers every ad exactly once across pages", () => {
    const boosted = 17;
    const regular = 30;
    const seenBoosted = new Set<number>();
    const seenRegular = new Set<number>();
    for (let page = 1; page <= Math.ceil((boosted + regular) / size); page++) {
      const p = planBoostedPage({ boostedCount: boosted, page, pageSize: size });
      for (let i = p.boostedStart; i < p.boostedEnd; i++) seenBoosted.add(i);
      for (let i = 0; i < p.regularTake && p.regularSkip + i < regular; i++) {
        seenRegular.add(p.regularSkip + i);
      }
    }
    expect(seenBoosted.size).toBe(boosted);
    expect(seenRegular.size).toBe(regular);
  });
});

describe("boostStart", () => {
  it("starts now when nothing is running", () => {
    expect(boostStart([], NOW)).toEqual(NOW);
  });

  it("starts when the running boost of the same kind ends, so buying again extends it", () => {
    expect(boostStart([future(3), future(1)], NOW)).toEqual(future(3));
  });

  it("ignores boosts that already ended", () => {
    expect(boostStart([future(-2)], NOW)).toEqual(NOW);
  });
});

describe("isBoostType", () => {
  it("accepts the three tiers only", () => {
    expect(isBoostType("FEATURED")).toBe(true);
    expect(isBoostType("PREMIUM")).toBe(true);
    expect(isBoostType("URGENT")).toBe(true);
    expect(isBoostType("BANNER")).toBe(false);
    expect(isBoostType(undefined)).toBe(false);
  });
});

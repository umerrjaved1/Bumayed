import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));

const { isBotUserAgent, statsFromRow } = await import("./engagement");

describe("isBotUserAgent", () => {
  it("counts normal browsers", () => {
    expect(
      isBotUserAgent(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1",
      ),
    ).toBe(false);
  });

  it("ignores crawlers, link previews and scripts", () => {
    for (const ua of [
      "Googlebot/2.1 (+http://www.google.com/bot.html)",
      "facebookexternalhit/1.1",
      "WhatsApp/2.23.20.0 A",
      "curl/8.4.0",
      "Mozilla/5.0 (X11; Linux x86_64) HeadlessChrome/120.0",
      "bumayed-smoke-test",
    ]) {
      expect(isBotUserAgent(ua)).toBe(true);
    }
  });

  it("ignores requests with no user agent", () => {
    expect(isBotUserAgent(null)).toBe(true);
    expect(isBotUserAgent("")).toBe(true);
  });
});

describe("statsFromRow", () => {
  it("maps counters and the saves count", () => {
    expect(
      statsFromRow({
        viewsCount: 120,
        phoneClicks: 7,
        whatsappClicks: 15,
        shareClicks: 3,
        _count: { favorites: 9 },
      }),
    ).toEqual({ views: 120, calls: 7, whatsapp: 15, shares: 3, saves: 9 });
  });

  it("treats a missing saves count as zero", () => {
    expect(
      statsFromRow({
        viewsCount: 0,
        phoneClicks: 0,
        whatsappClicks: 0,
        shareClicks: 0,
      }).saves,
    ).toBe(0);
  });
});

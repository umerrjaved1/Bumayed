import { prisma } from "@/lib/prisma";

type RateLimitOptions = {
  bucket: string;
  limit: number;
  windowMs: number;
};

/**
 * Fixed-window rate limiter persisted in PostgreSQL. One atomic upsert, so
 * concurrent requests cannot slip past the limit between a read and a write.
 * Returns { ok: false } once the count passes the limit.
 */
export async function consumeRateLimit({
  bucket,
  limit,
  windowMs,
}: RateLimitOptions): Promise<{ ok: boolean; remaining: number }> {
  const rows = await prisma.$queryRaw<{ count: number }[]>`
    INSERT INTO "auth_rate_limits" ("id", "bucket", "count", "windowStart", "updatedAt")
    VALUES (gen_random_uuid(), ${bucket}, 1, now(), now())
    ON CONFLICT ("bucket") DO UPDATE SET
      "count" = CASE
        WHEN "auth_rate_limits"."windowStart" < now() - (${windowMs} * interval '1 millisecond')
          THEN 1
        ELSE "auth_rate_limits"."count" + 1
      END,
      "windowStart" = CASE
        WHEN "auth_rate_limits"."windowStart" < now() - (${windowMs} * interval '1 millisecond')
          THEN now()
        ELSE "auth_rate_limits"."windowStart"
      END,
      "updatedAt" = now()
    RETURNING "count"
  `;
  const count = Number(rows[0]?.count ?? 1);
  return { ok: count <= limit, remaining: Math.max(0, limit - count) };
}

/**
 * The caller's IP. On Vercel the platform sets x-vercel-forwarded-for and
 * x-real-ip itself, so a client cannot spoof them. The leftmost
 * x-forwarded-for entry is client-controlled, so it is never trusted; the
 * rightmost is the hop our own proxy appended.
 */
export function clientIp(request: Request): string {
  const h = request.headers;
  const trusted = h.get("x-vercel-forwarded-for") ?? h.get("x-real-ip");
  if (trusted?.trim()) return trusted.split(",")[0].trim();
  const forwarded = h.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",").at(-1)?.trim() || "unknown";
  return "unknown";
}

import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

/**
 * Security headers on every response. The CSP covers framing, plugins,
 * <base> and form targets, and script-src limits scripts to our own origin
 * (inline stays allowed: strict mode would need per-request nonces).
 */
const isDev = process.env.NODE_ENV !== "production";

const securityHeaders = [
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains",
  },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  },
  {
    key: "Content-Security-Policy",
    value: [
      // Inline scripts stay allowed (Next.js needs nonces for strict mode),
      // but scripts from other origins and string-eval are blocked.
      `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
      "frame-ancestors 'none'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self' https://checkout.stripe.com",
      "upgrade-insecure-requests",
    ].join("; "),
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  serverExternalPackages: ["@aws-sdk/client-s3"],
  images: {
    // Listing photos: seed photos are local, uploads come from the public R2 bucket.
    remotePatterns: [{ protocol: "https", hostname: "*.r2.dev" }],
    formats: ["image/avif", "image/webp"],
    // 60 is the dimmed homepage hero; 75 is the default everywhere else.
    qualities: [60, 75],
  },
  // cacheComponents/partialPrefetching intentionally left OFF for the MVP
  // (playbook rule 13: boring, proven solutions; revisit before production).
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default withNextIntl(nextConfig);

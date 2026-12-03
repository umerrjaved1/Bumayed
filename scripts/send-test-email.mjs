#!/usr/bin/env node
/**
 * Sends one test email through Resend, the same way the site does.
 * The key is read from the environment, never written in this file
 * (the repository is public).
 *
 * PowerShell:
 *   $env:EMAIL_PROVIDER_API_KEY = "re_..."
 *   $env:EMAIL_FROM = "BuMayed <noreply@bumayed.com>"
 *   node scripts/send-test-email.mjs you@example.com
 *
 * Until bumayed.com is verified in Resend, use
 *   $env:EMAIL_FROM = "onboarding@resend.dev"
 * and send only to the email address of your Resend account.
 */
const to = process.argv[2];
const key = process.env.EMAIL_PROVIDER_API_KEY;
const from = process.env.EMAIL_FROM || "BuMayed <noreply@bumayed.com>";

if (!to || !key) {
  console.error(
    "Usage: set EMAIL_PROVIDER_API_KEY (and optionally EMAIL_FROM), then\n" +
      "  node scripts/send-test-email.mjs you@example.com",
  );
  process.exit(1);
}

const res = await fetch("https://api.resend.com/emails", {
  method: "POST",
  headers: {
    Authorization: `Bearer ${key}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    from,
    to: [to],
    subject: "BuMayed test email",
    text: "If you can read this, BuMayed can send email through Resend.",
    html: "<p>If you can read this, <strong>BuMayed</strong> can send email through Resend.</p>",
  }),
});

const body = await res.text();
if (res.ok) {
  console.log(`Sent from ${from} to ${to}. Resend id: ${JSON.parse(body).id}`);
} else {
  console.error(`Resend refused the email (${res.status}): ${body}`);
  if (res.status === 403 && /domain/i.test(body)) {
    console.error(
      "The sender domain is not verified yet. Finish the DNS records in Resend,\n" +
        'or test with $env:EMAIL_FROM = "onboarding@resend.dev" to your own address.',
    );
  }
  process.exit(1);
}

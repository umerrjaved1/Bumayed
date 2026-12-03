#!/usr/bin/env node
/**
 * Set a new password for a staff account (Super Admin or Moderator). You type the password
 * yourself (hidden); it is never printed or stored anywhere except as a
 * bcrypt hash in the database.
 *
 * PowerShell, from the project folder:
 *   npx vercel env pull .env.production.local --environment=production --yes
 *   node scripts/set-admin-password.mjs .env.production.local khalid@bumayed.com
 *
 * Several accounts in one run (asks for each password in turn):
 *   node scripts/set-admin-password.mjs .env.production.local a@bumayed.com b@bumayed.com
 */
import fs from "node:fs";
import readline from "node:readline";
import bcrypt from "bcryptjs";
import pg from "pg";

const [envFile, ...emails] = process.argv.slice(2);
if (!envFile || emails.length === 0) {
  console.error(
    "Usage: node scripts/set-admin-password.mjs <env file> <email> [more emails…]",
  );
  process.exit(1);
}

const env = Object.fromEntries(
  fs
    .readFileSync(envFile, "utf8")
    .split(/\r?\n/)
    .filter((l) => l.includes("=") && !l.startsWith("#"))
    .map((l) => {
      const i = l.indexOf("=");
      return [
        l.slice(0, i).trim(),
        l
          .slice(i + 1)
          .trim()
          .replace(/^"|"$/g, ""),
      ];
    }),
);
const url = env.DATABASE_URL_UNPOOLED || env.DATABASE_URL;
if (!url) {
  console.error(`No DATABASE_URL in ${envFile}`);
  process.exit(1);
}

/** Reads a line without echoing what is typed. */
function askHidden(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      terminal: true,
    });
    rl._writeToOutput = (s) => {
      if (s.includes(question)) rl.output.write(s);
    };
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write("\n");
      resolve(answer);
    });
  });
}

/** Asks until both entries match and the length is valid (3 tries). */
async function askPassword(email) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    const pw = await askHidden(
      `New password for ${email} (min 12 characters, hidden): `,
    );
    const again = await askHidden("Type it again: ");
    if (pw !== again) console.error("They don't match, try again.");
    else if (pw.length < 12 || pw.length > 128)
      console.error("Use 12 to 128 characters, try again.");
    else return pw;
  }
  return null;
}

const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  for (const email of emails) {
    const pw = await askPassword(email);
    if (!pw) {
      console.error(`Skipped ${email}. Nothing changed for it.`);
      process.exitCode = 1;
      continue;
    }
    const hash = await bcrypt.hash(pw, 12);
    const res = await client.query(
      `update users set "passwordHash" = $2, status = 'ACTIVE',
         "emailVerifiedAt" = coalesce("emailVerifiedAt", now()), "updatedAt" = now()
       where lower(email) = lower($1) and role in ('SUPER_ADMIN', 'MODERATOR')
       returning email, role`,
      [email, hash],
    );
    if (res.rowCount === 1) {
      console.log(
        `Password updated for ${res.rows[0].email} (${res.rows[0].role}).`,
      );
    } else {
      console.error(
        `No Super Admin or Moderator found with email ${email}. Nothing changed.`,
      );
      process.exitCode = 1;
    }
  }
} finally {
  await client.end();
}

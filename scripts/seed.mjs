// Runs during the Vercel build, after migrations. Idempotent: only adds missing people / clients.
//   SEED_PARTNER_EMAILS="a@x.io,b@y.com"  (Vercel env var; never committed)
import { neon } from "@neondatabase/serverless";

const url = process.env.DATABASE_URL;
if (!url) { console.log("seed: no DATABASE_URL, skipped"); process.exit(0); }
const sql = neon(url);
const emails = (process.env.SEED_PARTNER_EMAILS || "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
for (const e of emails) {
  await sql`insert into users (email, role) values (${e}, 'partner') on conflict (email) do nothing`;
}
await sql`insert into clients (slug, name, flow, stage, country) values ('ulc', 'ULC (Unconventional Leaders)', 'B', 'client', 'DE') on conflict (slug) do nothing`;
const [{ n }] = await sql`select count(*)::int as n from users where active`;
console.log(`seed: ${emails.length} partner email(s) checked; ${n} active user(s); ULC client present`);

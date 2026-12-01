// Vercel build step: apply committed SQL migrations, then seed. Skipped when no database is configured (local builds).
import { execSync } from "node:child_process";
if (!process.env.DATABASE_URL) { console.log("predeploy: no DATABASE_URL, skipping migrations and seed"); process.exit(0); }
execSync("npx drizzle-kit migrate", { stdio: "inherit" });
execSync("node scripts/seed.mjs", { stdio: "inherit" });

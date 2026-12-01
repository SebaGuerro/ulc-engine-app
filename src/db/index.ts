import "server-only";
import { neon } from "@neondatabase/serverless";
import { drizzle, type NeonHttpDatabase } from "drizzle-orm/neon-http";
import * as schema from "./schema";

// Created on first use, so `next build` works without database credentials on the build machine.
let _db: NeonHttpDatabase<typeof schema> | null = null;
function get() {
  if (_db) return _db;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set (Neon is connected for Preview and Production in Vercel).");
  _db = drizzle({ client: neon(url), schema });
  return _db;
}
export const db = new Proxy({} as NeonHttpDatabase<typeof schema>, { get: (_t, p) => Reflect.get(get(), p) });
export { schema };

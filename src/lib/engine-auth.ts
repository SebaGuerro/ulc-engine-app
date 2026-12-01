// The engine worker on ULC's machine calls /api/engine/* with a shared bearer token (ENGINE_TOKEN, Vercel env).
import "server-only";
import { timingSafeEqual, createHash } from "node:crypto";

export function engineAuthorized(req: Request): boolean {
  const expected = process.env.ENGINE_TOKEN;
  if (!expected || expected.length < 32) return false;
  const got = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const a = createHash("sha256").update(got).digest(), b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

export const unauthorized = () => new Response("Not found", { status: 404 });

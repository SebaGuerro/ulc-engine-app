// Worker: download one uploaded material (private Blob) to run the analysis on it.
import { and, eq } from "drizzle-orm";
import { get } from "@vercel/blob";
import { db, schema } from "@/db";
import { engineAuthorized, unauthorized } from "@/lib/engine-auth";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!engineAuthorized(req)) return unauthorized();
  const { id } = await params;
  const [d] = await db.select().from(schema.documents).where(and(eq(schema.documents.id, id), eq(schema.documents.kind, "material")));
  if (!d?.blobPath) return new Response("Not found", { status: 404 });
  const r = await get(d.blobPath, { access: "private", useCache: false });
  if (r?.statusCode !== 200 || !r.stream) return new Response("Not found", { status: 404 });
  return new Response(r.stream, { headers: { "Content-Type": d.contentType || "application/octet-stream", "Cache-Control": "no-store" } });
}

// Download an uploaded material: signed-in, access-checked, streamed from private storage (never a public link).
import { and, eq } from "drizzle-orm";
import { get } from "@vercel/blob";
import { db, schema } from "@/db";
import { requireClient, canSee } from "@/lib/dal";

export async function GET(_: Request, { params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = await params;
  const { user, client } = await requireClient(slug);
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response("Not found", { status: 404 });
  const [d] = await db.select().from(schema.documents).where(and(eq(schema.documents.id, id), eq(schema.documents.clientId, client.id), eq(schema.documents.kind, "material")));
  if (!d?.blobPath || !canSee(user, d.visibility, !!d.releasedToFounderAt)) return new Response("Not found", { status: 404 });
  const r = await get(d.blobPath, { access: "private" });
  if (r?.statusCode !== 200 || !r.stream) return new Response("Not found", { status: 404 });
  await db.insert(schema.events).values({ clientId: client.id, actor: user.email, type: "material_downloaded", detail: { id: d.id } });
  const name = (d.filename || "file").replace(/[^A-Za-z0-9._ -]+/g, "_");
  return new Response(r.stream, { headers: {
    "Content-Type": d.contentType || "application/octet-stream", "Content-Disposition": `attachment; filename="${name}"`,
    "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
  } });
}

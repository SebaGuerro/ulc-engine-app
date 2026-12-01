// Bridge (publish_to_app.mjs / the worker): upsert a client and its engine documents.
// Idempotent: a document whose content is unchanged (same client, kind, title and sha256) is not stored again;
// a changed one becomes a new version.
import { createHash } from "node:crypto";
import { and, eq, desc } from "drizzle-orm";
import { db, schema } from "@/db";
import { engineAuthorized, unauthorized } from "@/lib/engine-auth";

type Vis = (typeof schema.visibilityEnum.enumValues)[number];
type Doc = { kind: string; title: string; visibility: Vis; format?: "markdown" | "json"; body: string; sourcePath?: string };
type Body = { client: { slug: string; name: string; flow?: "A" | "B"; country?: string | null; synthetic?: boolean; regulatedCategory?: string | null; profile?: Record<string, string> }; documents?: Doc[] };

export async function POST(req: Request) {
  if (!engineAuthorized(req)) return unauthorized();
  const b = (await req.json()) as Body;
  const c = b.client;
  if (!c?.slug || !/^[a-z0-9-]{2,60}$/.test(c.slug) || !c.name) return Response.json({ error: "client.slug and client.name required" }, { status: 400 });
  let [client] = await db.select().from(schema.clients).where(eq(schema.clients.slug, c.slug));
  if (!client) {
    [client] = await db.insert(schema.clients).values({ slug: c.slug, name: c.name, flow: c.flow ?? "A", country: c.country ?? null, synthetic: !!c.synthetic, regulatedCategory: c.regulatedCategory ?? null, profile: c.profile ?? null }).returning();
    await db.insert(schema.events).values({ clientId: client.id, actor: "engine", type: "client_created" });
  }
  const vis = schema.visibilityEnum.enumValues as readonly string[];
  let added = 0, unchanged = 0;
  for (const d of b.documents ?? []) {
    if (!d.kind || !d.title || typeof d.body !== "string" || !vis.includes(d.visibility)) return Response.json({ error: `bad document ${d.kind}` }, { status: 400 });
    if (d.kind === "material") return Response.json({ error: "materials are uploaded in the app" }, { status: 400 });
    const sha = createHash("sha256").update(`${d.title}\n${d.body}`).digest("hex");
    const [same] = await db.select({ id: schema.documents.id }).from(schema.documents)
      .where(and(eq(schema.documents.clientId, client.id), eq(schema.documents.kind, d.kind), eq(schema.documents.sha256, sha)));
    if (same) { unchanged++; continue; }
    const [last] = await db.select({ version: schema.documents.version }).from(schema.documents)
      .where(and(eq(schema.documents.clientId, client.id), eq(schema.documents.kind, d.kind), eq(schema.documents.title, d.title)))
      .orderBy(desc(schema.documents.version)).limit(1);
    await db.insert(schema.documents).values({ clientId: client.id, kind: d.kind, title: d.title, visibility: d.visibility, format: d.format ?? "markdown", body: d.body, sourcePath: d.sourcePath ?? null, sha256: sha, version: (last?.version ?? 0) + 1 });
    added++;
  }
  if (added) await db.insert(schema.events).values({ clientId: client.id, actor: "engine", type: "documents_published", detail: { added } });
  return Response.json({ client: client.slug, added, unchanged });
}

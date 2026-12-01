// Worker: claim the oldest queued job (one at a time). Returns 204 when there is nothing to do.
import { sql, eq, and, asc } from "drizzle-orm";
import { db, schema } from "@/db";
import { engineAuthorized, unauthorized } from "@/lib/engine-auth";

export async function POST(req: Request) {
  if (!engineAuthorized(req)) return unauthorized();
  const { worker = "engine" } = await req.json().catch(() => ({}));
  const rows = await db.execute(sql`
    update jobs set status = 'running', claimed_by = ${String(worker).slice(0, 80)}, started_at = now(), heartbeat_at = now(), step = 'starting', message = null
    where id = (select id from jobs where status = 'queued' order by created_at limit 1 for update skip locked)
    returning id`);
  const id = (rows.rows?.[0] as { id?: string } | undefined)?.id;
  if (!id) return new Response(null, { status: 204 });
  const [job] = await db.select().from(schema.jobs).where(eq(schema.jobs.id, id));
  const [client] = await db.select().from(schema.clients).where(eq(schema.clients.id, job.clientId));
  const materials = await db.select({ id: schema.documents.id, filename: schema.documents.filename, contentType: schema.documents.contentType, sizeBytes: schema.documents.sizeBytes })
    .from(schema.documents).where(and(eq(schema.documents.clientId, client.id), eq(schema.documents.kind, "material"))).orderBy(asc(schema.documents.createdAt));
  await db.insert(schema.events).values({ clientId: client.id, actor: "engine", type: "job_started", detail: { job: id, kind: job.kind } });
  return Response.json({
    job: { id: job.id, kind: job.kind, input: job.input },
    client: { id: client.id, slug: client.slug, name: client.name, flow: client.flow, synthetic: client.synthetic, country: client.country, profile: client.profile ?? {} },
    materials,
  });
}

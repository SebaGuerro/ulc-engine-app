// Worker: progress and result of a job (step, message, final status, exit code, cost). Also the heartbeat.
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { engineAuthorized, unauthorized } from "@/lib/engine-auth";

const FINAL = ["done", "failed", "blocked", "waiting_answers"] as const;
type Status = (typeof schema.jobStatusEnum.enumValues)[number];

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!engineAuthorized(req)) return unauthorized();
  const { id } = await params;
  const b = (await req.json().catch(() => ({}))) as { status?: Status; step?: string; message?: string; exitCode?: number; costUsd?: string; stage?: string };
  const [job] = await db.select().from(schema.jobs).where(eq(schema.jobs.id, id));
  if (!job) return new Response("Not found", { status: 404 });
  if (job.status === "cancelled") return Response.json({ cancelled: true });
  const final = b.status && (FINAL as readonly string[]).includes(b.status);
  await db.update(schema.jobs).set({
    ...(b.status && { status: b.status }), ...(b.step !== undefined && { step: b.step.slice(0, 200) }),
    ...(b.message !== undefined && { message: b.message.slice(0, 4000) }), ...(b.exitCode !== undefined && { exitCode: b.exitCode }),
    ...(b.costUsd !== undefined && { costUsd: b.costUsd }), heartbeatAt: new Date(), ...(final && { finishedAt: new Date() }),
  }).where(eq(schema.jobs.id, id));
  const stages = schema.stageEnum.enumValues as readonly string[];
  if (b.stage && stages.includes(b.stage)) {
    await db.update(schema.clients).set({ stage: b.stage as (typeof schema.stageEnum.enumValues)[number], updatedAt: new Date() }).where(eq(schema.clients.id, job.clientId));
  }
  if (final) await db.insert(schema.events).values({ clientId: job.clientId, actor: "engine", type: `job_${b.status}`, detail: { job: id, exitCode: b.exitCode ?? null, message: b.message?.slice(0, 300) ?? null } });
  return Response.json({ ok: true });
}

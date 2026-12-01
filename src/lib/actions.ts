"use server";
// Workspace mutations. Every action re-checks the signed-in user and their access to the client on the server.
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createHash } from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import { head } from "@vercel/blob";
import { db, schema } from "@/db";
import { requireUser, requireClient, isStaff } from "@/lib/dal";

const str = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max);
const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
const ACTIVE = ["queued", "running"] as const;

export type FormState = { error?: string } | undefined;

export async function createFounder(_: FormState, f: FormData): Promise<FormState> {
  const u = await requireUser();
  if (!isStaff(u)) return { error: "Only partners and team can add founders." };
  const company = str(f, "company", 120), name = str(f, "name", 120), email = str(f, "email", 200).toLowerCase();
  const country = str(f, "country", 2).toUpperCase(), role = str(f, "role", 80), language = str(f, "language", 5) || "en";
  const source = str(f, "source", 20) || "referral", referrer = str(f, "referrer", 120);
  const synthetic = f.get("synthetic") === "on";
  if (!company || !name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Company, founder name and a valid email are required." };
  if (!/^[A-Z]{2}$/.test(country)) return { error: "Country must be a two-letter code, e.g. DE." };
  // Real founders stay blocked until the privacy notice is approved (same gate as the engine's intake).
  if (!synthetic && process.env.FLOW_A_REAL_FOUNDERS !== "open") return { error: "Real founders are blocked until the privacy notice is approved. Tick “Test data” for a test founder." };
  let slug = (synthetic ? "test-" : "") + slugify(company);
  if (slug.length < 2) return { error: "Company name needs letters or digits." };
  const taken = await db.select({ slug: schema.clients.slug }).from(schema.clients);
  const used = new Set(taken.map((t) => t.slug));
  for (let i = 2; used.has(slug); i++) slug = `${slug.replace(/-\d+$/, "")}-${i}`;
  const [c] = await db.insert(schema.clients).values({
    slug, name: company, flow: "A", stage: "intake", country, synthetic,
    profile: { name, email, role, company, language, source, ...(referrer && { referrer }) },
  }).returning();
  await db.insert(schema.events).values({ clientId: c.id, actor: u.email, type: "client_created", detail: { synthetic } });
  redirect(`/clients/${slug}?tab=materials`);
}

/** Called by the browser after a direct upload to Blob: checks the file really is in this client's folder, then records it. */
export async function registerMaterial(slug: string, file: { pathname: string; filename: string }) {
  const { user, client } = await requireClient(slug);
  if (!isStaff(user)) throw new Error("Not allowed");
  if (!file.pathname.startsWith(`clients/${client.id}/materials/`)) throw new Error("Wrong folder");
  const meta = await head(file.pathname);
  await db.insert(schema.documents).values({
    clientId: client.id, kind: "material", title: file.filename.slice(0, 200), visibility: "internal", format: "blob",
    blobPath: meta.pathname, filename: file.filename.slice(0, 200), contentType: meta.contentType, sizeBytes: meta.size,
    uploadedBy: user.email, sha256: createHash("sha256").update(meta.pathname).digest("hex"),
  }).onConflictDoNothing();
  await db.insert(schema.events).values({ clientId: client.id, actor: user.email, type: "material_uploaded", detail: { filename: file.filename } });
  revalidatePath(`/clients/${slug}`);
}

export async function removeMaterial(slug: string, id: string) {
  const { user, client } = await requireClient(slug);
  if (!isStaff(user)) throw new Error("Not allowed");
  await db.delete(schema.documents).where(and(eq(schema.documents.id, id), eq(schema.documents.clientId, client.id), eq(schema.documents.kind, "material")));
  await db.insert(schema.events).values({ clientId: client.id, actor: user.email, type: "material_removed", detail: { id } });
  revalidatePath(`/clients/${slug}`);
}

/** Queue intake + V7.5 run 1 + interview brief. Optional founder answers to the open intake questions. */
export async function queueAssessment(slug: string, _: FormState, f: FormData): Promise<FormState> {
  const { user, client } = await requireClient(slug);
  if (!isStaff(user)) return { error: "Only partners and team can start an assessment." };
  if (client.flow !== "A") return { error: "Assessments are for founders (Flow A)." };
  const active = await db.select({ id: schema.jobs.id }).from(schema.jobs).where(and(eq(schema.jobs.clientId, client.id), inArray(schema.jobs.status, [...ACTIVE])));
  if (active.length) return { error: "An assessment is already queued or running for this founder." };
  const mats = await db.select({ id: schema.documents.id }).from(schema.documents).where(and(eq(schema.documents.clientId, client.id), eq(schema.documents.kind, "material")));
  if (!mats.length) return { error: "Upload at least one document first." };
  const answers: Record<string, string> = {};
  for (const [k, v] of f.entries()) if (/^q\d{1,2}$/.test(k) && String(v).trim()) answers[k] = String(v).trim().slice(0, 4000);
  await db.insert(schema.jobs).values({ clientId: client.id, kind: "assessment", requestedBy: user.email, input: Object.keys(answers).length ? { answers } : null });
  await db.insert(schema.events).values({ clientId: client.id, actor: user.email, type: "assessment_requested", detail: { answers: Object.keys(answers) } });
  revalidatePath(`/clients/${slug}`);
  redirect(`/clients/${slug}?tab=overview`);
}

export async function cancelJob(slug: string, id: string) {
  const { user, client } = await requireClient(slug);
  if (!isStaff(user)) throw new Error("Not allowed");
  await db.update(schema.jobs).set({ status: "cancelled", finishedAt: new Date(), message: `Cancelled by ${user.email}` })
    .where(and(eq(schema.jobs.id, id), eq(schema.jobs.clientId, client.id), inArray(schema.jobs.status, [...ACTIVE])));
  await db.insert(schema.events).values({ clientId: client.id, actor: user.email, type: "job_cancelled", detail: { job: id } });
  revalidatePath(`/clients/${slug}`);
}

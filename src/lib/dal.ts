// Data-access layer: every page and route handler gets its user and client through here,
// so access rules live in one place and run on the server for every request.
import "server-only";
import { cache } from "react";
import { redirect, notFound } from "next/navigation";
import { and, eq, sql, desc } from "drizzle-orm";
import { auth } from "@/auth";
import { db, schema } from "@/db";

export type Role = (typeof schema.roleEnum.enumValues)[number];
export type User = typeof schema.users.$inferSelect;

/** Signed-in, active user from the database, or redirect to /login. */
export const requireUser = cache(async (): Promise<User> => {
  const session = await auth();
  const email = session?.user?.email?.toLowerCase();
  if (!email) redirect("/login");
  const [u] = await db.select().from(schema.users).where(eq(sql`lower(${schema.users.email})`, email));
  if (!u || !u.active) redirect("/login?error=AccessDenied");
  return u;
});

export const isStaff = (u: User) => u.role === "partner" || u.role === "team";

export async function requireRole(...roles: Role[]): Promise<User> {
  const u = await requireUser();
  if (!roles.includes(u.role)) notFound(); // 404, not 403: don't reveal what exists
  return u;
}

/** Clients this user may open. Staff: all. Compliance / founder: only their memberships. */
export async function listClientsFor(u: User) {
  if (isStaff(u)) return db.select().from(schema.clients).orderBy(schema.clients.flow, schema.clients.name);
  return db.select({ c: schema.clients }).from(schema.clients)
    .innerJoin(schema.clientMembers, eq(schema.clientMembers.clientId, schema.clients.id))
    .where(eq(schema.clientMembers.userId, u.id))
    .then((rows) => rows.map((r) => r.c));
}

/** One client, or 404 if it doesn't exist or this user has no access to it. */
export async function requireClient(slug: string) {
  const u = await requireUser();
  const [c] = await db.select().from(schema.clients).where(eq(schema.clients.slug, slug));
  if (!c) notFound();
  if (!isStaff(u)) {
    const [m] = await db.select().from(schema.clientMembers)
      .where(and(eq(schema.clientMembers.clientId, c.id), eq(schema.clientMembers.userId, u.id)));
    if (!m) notFound();
  }
  return { user: u, client: c };
}

/** Which document visibilities a role may read. Founders get "founder" docs only once released (step 3). */
export function canSee(u: User, visibility: "internal" | "founder" | "review", released: boolean) {
  if (isStaff(u)) return true;
  if (u.role === "compliance") return visibility === "review";
  if (u.role === "founder") return visibility === "founder" && released;
  return false;
}

/** Documents of one client this user may read: the latest version of each engine document, plus every material. */
export async function docsFor(u: User, clientId: string) {
  const all = await db.select({
    id: schema.documents.id, kind: schema.documents.kind, title: schema.documents.title, visibility: schema.documents.visibility,
    releasedToFounderAt: schema.documents.releasedToFounderAt, format: schema.documents.format, version: schema.documents.version,
    filename: schema.documents.filename, sizeBytes: schema.documents.sizeBytes, uploadedBy: schema.documents.uploadedBy, createdAt: schema.documents.createdAt,
  }).from(schema.documents).where(eq(schema.documents.clientId, clientId)).orderBy(desc(schema.documents.createdAt));
  const seen = new Set<string>();
  return all.filter((d) => {
    if (!canSee(u, d.visibility, !!d.releasedToFounderAt)) return false;
    if (d.kind === "material") return true;
    const k = `${d.kind}|${d.title}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/** One document of one client, or 404 when missing or not visible to this user. Opening an internal document is logged. */
export async function requireDoc(slug: string, id: string) {
  const { user, client } = await requireClient(slug);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [d] = await db.select().from(schema.documents).where(and(eq(schema.documents.id, id), eq(schema.documents.clientId, client.id)));
  if (!d || !canSee(user, d.visibility, !!d.releasedToFounderAt)) notFound();
  if (d.visibility === "internal") await db.insert(schema.events).values({ clientId: client.id, actor: user.email, type: "document_opened", detail: { id: d.id, kind: d.kind } });
  return { user, client, doc: d };
}

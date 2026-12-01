// Browser → private Blob uploads (files go straight to storage, so large decks work).
// Only partners and team, only into the materials folder of a client they can open.
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { eq, sql } from "drizzle-orm";
import { auth } from "@/auth";
import { db, schema } from "@/db";

const ALLOWED = [
  "application/pdf", "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "text/plain", "text/markdown", "text/csv", "image/png", "image/jpeg",
];

export async function POST(request: Request) {
  const body = (await request.json()) as HandleUploadBody;
  try {
    const json = await handleUpload({
      body, request,
      onBeforeGenerateToken: async (pathname) => {
        const email = (await auth())?.user?.email?.toLowerCase();
        if (!email) throw new Error("Not signed in");
        const [u] = await db.select().from(schema.users).where(eq(sql`lower(${schema.users.email})`, email));
        if (!u?.active || !["partner", "team"].includes(u.role)) throw new Error("Not allowed");
        const m = pathname.match(/^clients\/([0-9a-f-]{36})\/materials\/[^/]+$/);
        if (!m) throw new Error("Bad path");
        const [c] = await db.select({ id: schema.clients.id }).from(schema.clients).where(eq(schema.clients.id, m[1]));
        if (!c) throw new Error("Unknown client");
        return { allowedContentTypes: ALLOWED, maximumSizeInBytes: 50 * 1024 * 1024, addRandomSuffix: true, tokenPayload: JSON.stringify({ email, clientId: c.id }) };
      },
    });
    return Response.json(json);
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Upload refused" }, { status: 400 });
  }
}

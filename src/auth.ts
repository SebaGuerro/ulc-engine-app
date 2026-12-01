import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";

// Google sign-in, allow-list in the `users` table. JWT sessions (no auth tables needed);
// the role is re-read from the database on every request by the data-access layer (src/lib/dal.ts),
// so deactivating someone takes effect immediately.
export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [Google],
  session: { strategy: "jwt", maxAge: 60 * 60 * 12 }, // 12 h
  pages: { signIn: "/login", error: "/login" },
  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider !== "google" || !profile?.email || profile.email_verified !== true) return false;
      const email = profile.email.toLowerCase();
      const [u] = await db.select().from(schema.users).where(eq(sql`lower(${schema.users.email})`, email));
      if (!u || !u.active) return false;
      await db.update(schema.users).set({ lastSignInAt: new Date(), name: u.name ?? profile.name ?? null }).where(eq(schema.users.id, u.id));
      await db.insert(schema.events).values({ actor: email, type: "sign_in" });
      return true;
    },
    jwt({ token, profile }) {
      if (profile?.email) token.email = profile.email.toLowerCase();
      return token;
    },
  },
});

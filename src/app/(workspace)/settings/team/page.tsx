import { requireRole } from "@/lib/dal";
import { db, schema } from "@/db";

export const metadata = { title: "Team" };

export default async function Team() {
  await requireRole("partner");
  const users = await db.select().from(schema.users).orderBy(schema.users.role, schema.users.email);
  return (
    <>
      <h1>Team</h1>
      <p className="sub">People who can sign in. Only partners see this page.</p>
      <div className="card">
        <table>
          <thead><tr><th>Email</th><th>Role</th><th className="hide-sm">Last sign-in</th><th>Status</th></tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>{u.email}</td><td>{u.role}</td>
                <td className="hide-sm">{u.lastSignInAt ? u.lastSignInAt.toISOString().slice(0, 16).replace("T", " ") : "never"}</td>
                <td>{u.active ? "active" : <span className="chip chip-warn">inactive</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

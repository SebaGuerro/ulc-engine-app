import Link from "next/link";
import { requireUser, listClientsFor, isStaff } from "@/lib/dal";
import { STAGE } from "@/lib/labels";

export const metadata = { title: "Clients" };


export default async function Clients() {
  const user = await requireUser();
  const clients = await listClientsFor(user);
  return (
    <>
      <div className="head-row"><h1>Clients</h1>{isStaff(user) && <Link className="btn btn-primary" href="/clients/new">New founder</Link>}</div>
      <p className="sub">{clients.length} {clients.length === 1 ? "client" : "clients"}. ULC&apos;s own content runs as Flow B.</p>
      <div className="card">
        {clients.length === 0 ? <div className="empty">No clients yet. They appear here after intake.</div> : (
          <table>
            <thead><tr><th>Client</th><th>Flow</th><th>Stage</th><th className="hide-sm">Country</th><th className="hide-sm">Flags</th></tr></thead>
            <tbody>
              {clients.map((c) => (
                <tr key={c.id}>
                  <td><Link href={`/clients/${c.slug}`}>{c.name}</Link></td>
                  <td><span className={c.flow === "B" ? "chip chip-b" : "chip"}>{c.flow === "B" ? "B · ULC" : "A · Founder"}</span></td>
                  <td>{STAGE[c.stage] ?? c.stage}</td>
                  <td className="hide-sm">{c.country ?? "—"}</td>
                  <td className="hide-sm">
                    {c.regulatedCategory && <span className="chip chip-warn">Regulated: {c.regulatedCategory}</span>}{" "}
                    {c.synthetic && <span className="chip">Test data</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}

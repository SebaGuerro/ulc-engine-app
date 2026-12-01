import Link from "next/link";
import { signOut } from "@/auth";
import { requireUser } from "@/lib/dal";

export default async function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <Link href="/clients" aria-label="ULC Engine home">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/ulc-logo.png" alt="ULC" />
          </Link>
          <nav className="nav">
            <Link href="/clients">Clients</Link>
            {user.role === "partner" && <Link href="/settings/team">Team</Link>}
          </nav>
          <div className="who">
            <span>{user.email} · {user.role}</span>
            <form action={async () => { "use server"; await signOut({ redirectTo: "/login" }); }}>
              <button className="btn" type="submit">Sign out</button>
            </form>
          </div>
        </div>
      </header>
      <main>{children}</main>
    </>
  );
}

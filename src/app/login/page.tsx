import { redirect } from "next/navigation";
import { auth, signIn } from "@/auth";

export const metadata = { title: "Sign in" };

const ERRORS: Record<string, string> = {
  AccessDenied: "This Google account isn't on the ULC Engine list. Ask a ULC partner to add you.",
  Configuration: "Sign-in isn't configured yet. Please tell the ULC team.",
};

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const session = await auth();
  if (session?.user && !error) redirect("/clients");
  return (
    <div className="login">
      <div className="card">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/ulc-logo.png" alt="ULC" />
        <h1>ULC Engine</h1>
        <p className="sub">Private workspace for the ULC team.</p>
        {error && <div className="error" role="alert">{ERRORS[error] ?? "Sign-in failed. Please try again."}</div>}
        <form action={async () => { "use server"; await signIn("google", { redirectTo: "/clients" }); }}>
          <button className="btn btn-primary" type="submit" style={{ width: "100%" }}>Sign in with Google</button>
        </form>
      </div>
    </div>
  );
}

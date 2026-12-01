import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser, isStaff } from "@/lib/dal";
import { NewFounderForm } from "@/components/NewFounderForm";

export const metadata = { title: "New founder" };

export default async function NewFounder() {
  const u = await requireUser();
  if (!isStaff(u)) notFound();
  return (
    <>
      <p className="crumb"><Link href="/clients">Clients</Link> /</p>
      <h1>New founder</h1>
      <p className="sub">Create the founder, then upload their documents and start the assessment.</p>
      <NewFounderForm realOpen={process.env.FLOW_A_REAL_FOUNDERS === "open"} />
    </>
  );
}

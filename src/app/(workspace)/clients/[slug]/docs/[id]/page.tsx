import Link from "next/link";
import { requireDoc } from "@/lib/dal";
import { renderMarkdown } from "@/lib/markdown";
import { VISIBILITY, TAB_OF_KIND, fmtDate } from "@/lib/labels";

export const metadata = { title: "Document" };

export default async function Doc({ params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = await params;
  const { client, doc } = await requireDoc(slug, id);
  const v = VISIBILITY[doc.visibility];
  const tab = TAB_OF_KIND[doc.kind] ?? "overview";
  const html = doc.format === "json"
    ? `<pre>${(doc.body ?? "").replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!)}</pre>`
    : renderMarkdown(doc.body ?? "");
  return (
    <>
      <p className="crumb"><Link href="/clients">Clients</Link> / <Link href={`/clients/${slug}?tab=${tab}`}>{client.name}</Link> /</p>
      <h1>{doc.title}</h1>
      <p className="sub">
        <span className={v.cls}>{v.label}</span>{" "}
        {doc.visibility === "founder" && (doc.releasedToFounderAt ? <span className="chip">Released {fmtDate(doc.releasedToFounderAt)}</span> : <span className="chip">Not released</span>)}{" "}
        Version {doc.version} · {fmtDate(doc.createdAt)}
      </p>
      <article className="card pad prose" dangerouslySetInnerHTML={{ __html: html }} />
    </>
  );
}

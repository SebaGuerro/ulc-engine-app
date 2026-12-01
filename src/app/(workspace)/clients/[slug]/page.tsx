import Link from "next/link";
import { and, desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireClient, docsFor, isStaff } from "@/lib/dal";
import { STAGE, JOB_STATUS, VISIBILITY, TAB_OF_KIND, TABS, fmtDate, fmtSize } from "@/lib/labels";
import { cancelJob, removeMaterial } from "@/lib/actions";
import { Uploader } from "@/components/Uploader";
import { AutoRefresh } from "@/components/AutoRefresh";
import { AssessmentForm, type OpenQuestion } from "@/components/AssessmentForm";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return { title: slug };
}

/** Running job with no heartbeat for 10 minutes: the worker probably stopped. */
const staleSince = (t: Date | null) => !!t && Date.now() - new Date(t).getTime() > 10 * 60 * 1000;

type Doc = Awaited<ReturnType<typeof docsFor>>[number];

function DocList({ slug, docs, empty }: { slug: string; docs: Doc[]; empty: string }) {
  if (!docs.length) return <div className="card empty">{empty}</div>;
  return (
    <div className="card">
      <table>
        <thead><tr><th>Document</th><th>Who can see it</th><th className="hide-sm">Updated</th></tr></thead>
        <tbody>
          {docs.map((d) => (
            <tr key={d.id}>
              <td><Link href={`/clients/${slug}/docs/${d.id}`}>{d.title}</Link>{d.version > 1 && <span className="hint"> · v{d.version}</span>}</td>
              <td><span className={VISIBILITY[d.visibility].cls}>{VISIBILITY[d.visibility].label}</span>
                {d.visibility === "founder" && !d.releasedToFounderAt && <span className="hint"> · not released</span>}</td>
              <td className="hide-sm">{fmtDate(d.createdAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function ClientPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ tab?: string }> }) {
  const { slug } = await params;
  const { tab: tabParam } = await searchParams;
  const { user, client } = await requireClient(slug);
  const staff = isStaff(user);
  const tab = TABS.some((t) => t.id === tabParam) ? tabParam! : "overview";
  const docs = await docsFor(user, client.id);
  const byTab = (t: string) => docs.filter((d) => d.kind !== "material" && (TAB_OF_KIND[d.kind] ?? "overview") === t);
  const materials = docs.filter((d) => d.kind === "material");
  const [job] = staff ? await db.select().from(schema.jobs).where(eq(schema.jobs.clientId, client.id)).orderBy(desc(schema.jobs.createdAt)).limit(1) : [];
  const active = job && (job.status === "queued" || job.status === "running");
  const events = staff ? await db.select().from(schema.events).where(eq(schema.events.clientId, client.id)).orderBy(desc(schema.events.at)).limit(15) : [];
  let questions: OpenQuestion[] = [];
  if (staff && job?.status === "waiting_answers") {
    const [q] = await db.select({ body: schema.documents.body }).from(schema.documents)
      .where(and(eq(schema.documents.clientId, client.id), eq(schema.documents.kind, "open_questions"))).orderBy(desc(schema.documents.createdAt)).limit(1);
    try { questions = JSON.parse(q?.body ?? "[]"); } catch { questions = []; }
  }
  const p = client.profile ?? {};

  return (
    <>
      {active && <AutoRefresh />}
      <p className="crumb"><Link href="/clients">Clients</Link> /</p>
      <h1>{client.name}</h1>
      <p className="sub">
        {client.flow === "B" ? "Flow B · ULC's own content" : "Flow A · founder"} · {STAGE[client.stage] ?? client.stage}
        {client.synthetic && <> · <span className="chip">Test data</span></>}
        {client.regulatedCategory && <> · <span className="chip chip-warn">Regulated: {client.regulatedCategory}</span></>}
      </p>
      <nav className="tabs" aria-label="Sections">
        {TABS.map((t) => <Link key={t.id} href={`/clients/${slug}?tab=${t.id}`} aria-current={t.id === tab ? "page" : undefined}>{t.label}</Link>)}
      </nav>

      {tab === "overview" && (
        <div className="stack">
          {staff && client.flow === "A" && (
            <section className="card pad">
              <h2>Assessment</h2>
              {!job && <p className="hint">Not started. Upload the founder&apos;s documents under <Link href={`/clients/${slug}?tab=materials`}>Intake &amp; materials</Link>, then start the assessment there.</p>}
              {job && (
                <>
                  <p><strong>{JOB_STATUS[job.status]}</strong>{job.step && active ? ` · ${job.step}` : ""}</p>
                  {job.message && <p className="hint pre">{job.message}</p>}
                  <p className="hint">Requested by {job.requestedBy} · {fmtDate(job.createdAt)}{job.finishedAt ? ` · finished ${fmtDate(job.finishedAt)}` : ""}{job.costUsd ? ` · cost about $${job.costUsd}` : ""}</p>
                  {job.status === "queued" && <p className="hint">The engine worker (Fly.io) picks this up within about 20 seconds.</p>}
                  {job.status === "running" && staleSince(job.heartbeatAt) && <p className="error">No sign of life from the engine for over 10 minutes. The worker may have stopped.</p>}
                  {active && <form action={cancelJob.bind(null, slug, job.id)}><button className="btn" type="submit">Cancel</button></form>}
                  {job.status === "waiting_answers" && <p>Confirm the intake (the goal is required) under <Link href={`/clients/${slug}?tab=materials`}>Intake &amp; materials</Link>.</p>}
                </>
              )}
            </section>
          )}
          {staff && client.flow === "A" && (
            <section className="card pad">
              <h2>Founder</h2>
              <dl className="dl">
                <dt>Name</dt><dd>{p.name || "—"}{p.role ? `, ${p.role}` : ""}</dd>
                <dt>Email</dt><dd>{p.email || "—"}</dd>
                <dt>Country</dt><dd>{client.country || "—"}</dd>
                <dt>Source</dt><dd>{p.source || "—"}{p.referrer ? ` (via ${p.referrer})` : ""}</dd>
              </dl>
            </section>
          )}
          {staff && (
            <section className="card pad">
              <h2>Timeline</h2>
              {events.length === 0 ? <p className="hint">Nothing yet.</p> : (
                <ul className="timeline">{events.map((e) => <li key={e.id}><span className="hint">{fmtDate(e.at)}</span> {e.type.replaceAll("_", " ")} <span className="hint">· {e.actor}</span></li>)}</ul>
              )}
            </section>
          )}
          {!staff && <DocList slug={slug} docs={docs.filter((d) => d.kind !== "material")} empty="Nothing to show yet." />}
        </div>
      )}

      {tab === "materials" && (
        <div className="stack">
          {staff && client.flow === "A" && job?.status === "waiting_answers" && questions.length > 0 && (
            <section className="card pad">
              <h2>Check the intake before the assessment runs</h2>
              <p className="hint">The engine read the documents and filled in what it found. The founder&apos;s 3–6 month goal must be confirmed (by the founder, or by you on their behalf) before V7.5 runs. You can also send them the founder message below and paste their replies. New documents uploaded meanwhile are read when you continue.</p>
              <AssessmentForm slug={slug} questions={questions} label="Save answers and continue the assessment" />
            </section>
          )}
          <section className="card pad">
            <h2>Founder documents</h2>
            {materials.length === 0 ? <p className="hint">No documents yet.</p> : (
              <table>
                <tbody>
                  {materials.map((m) => (
                    <tr key={m.id}>
                      <td><a href={`/clients/${slug}/files/${m.id}`}>{m.filename || m.title}</a> <span className="hint">{fmtSize(m.sizeBytes)}</span></td>
                      <td className="hide-sm hint">{m.uploadedBy} · {fmtDate(m.createdAt)}</td>
                      <td>{staff && !active && <form action={removeMaterial.bind(null, slug, m.id)}><button className="btn btn-quiet" type="submit">Remove</button></form>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {staff && client.flow === "A" && <Uploader slug={slug} clientId={client.id} />}
          </section>
          {staff && client.flow === "A" && materials.length > 0 && !active && job?.status !== "waiting_answers" && (
            <section className="card pad">
              <h2>{job ? "Run the assessment again" : "Start the assessment"}</h2>
              <p className="hint">The engine reads the documents, pre-fills the intake questions, runs the V7.5 assessment and writes the founder report and the interview brief. It takes several minutes and costs about $2–4 in AI usage. Nothing goes to the founder automatically: a partner releases the report.</p>
              <AssessmentForm slug={slug} questions={[]} label={job ? "Run again" : "Start the assessment"} />
            </section>
          )}
          <DocList slug={slug} docs={byTab("materials")} empty="The intake answers and the founder message appear here after the engine has read the documents." />
        </div>
      )}

      {tab === "assessment" && <DocList slug={slug} docs={byTab("assessment")} empty="No assessment yet." />}
      {tab === "interview" && <DocList slug={slug} docs={byTab("interview")} empty="The interview brief appears here after the assessment; the transcript and summaries after the interview." />}
      {tab === "market" && <DocList slug={slug} docs={byTab("market")} empty="No market research for this client." />}
      {tab === "campaigns" && <DocList slug={slug} docs={byTab("campaigns")} empty="No campaigns yet. The review queue moves in with the next milestone (S3)." />}
    </>
  );
}

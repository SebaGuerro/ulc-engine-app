"use client";
import { useActionState } from "react";
import { queueAssessment, type FormState } from "@/lib/actions";

export type OpenQuestion = { id: string; question: string; optional?: boolean; required?: boolean; prefill?: string | null; source?: string | null };

function Question({ q }: { q: OpenQuestion }) {
  const tag = q.required ? " (required)" : q.optional ? " (optional, qualification)" : " (optional)";
  return (
    <label className="field">
      <span>{q.question}<span className="hint">{tag}</span></span>
      {q.source && <span className="hint">From: {q.source}</span>}
      <textarea name={q.id} rows={q.prefill ? 3 : 2} defaultValue={q.prefill ?? ""} required={q.required} />
    </label>
  );
}

export function AssessmentForm({ slug, questions, label }: { slug: string; questions: OpenQuestion[]; label: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(queueAssessment.bind(null, slug), undefined);
  const fromDocs = questions.filter((q) => q.prefill);
  const open = questions.filter((q) => !q.prefill);
  return (
    <form action={action} className="stack">
      {fromDocs.length > 0 && (
        <fieldset className="stack">
          <legend><strong>Taken from the documents ({fromDocs.length})</strong></legend>
          <p className="hint">Check these with the founder and correct anything that&apos;s off. Submitting them as shown counts as confirmed.</p>
          {fromDocs.map((q) => <Question key={q.id} q={q} />)}
        </fieldset>
      )}
      {open.length > 0 && (
        <fieldset className="stack">
          <legend><strong>{fromDocs.length ? `Not in the documents (${open.length})` : "Questions"}</strong></legend>
          {fromDocs.length > 0 && <p className="hint">Fill in what the founder told you. Leave empty what you don&apos;t know yet: the interview covers it.</p>}
          {open.map((q) => <Question key={q.id} q={q} />)}
        </fieldset>
      )}
      {state?.error && <div className="error" role="alert">{state.error}</div>}
      <div><button className="btn btn-primary" type="submit" disabled={pending}>{pending ? "Queuing…" : label}</button></div>
    </form>
  );
}

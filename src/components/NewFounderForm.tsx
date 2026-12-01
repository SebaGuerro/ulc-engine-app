"use client";
import { useActionState } from "react";
import { createFounder, type FormState } from "@/lib/actions";

export function NewFounderForm({ realOpen }: { realOpen: boolean }) {
  const [state, action, pending] = useActionState<FormState, FormData>(createFounder, undefined);
  return (
    <form action={action} className="stack card pad">
      <div className="grid2">
        <label className="field"><span>Company</span><input name="company" required maxLength={120} /></label>
        <label className="field"><span>Country (2 letters)</span><input name="country" required maxLength={2} placeholder="DE" /></label>
        <label className="field"><span>Founder name</span><input name="name" required maxLength={120} /></label>
        <label className="field"><span>Role</span><input name="role" maxLength={80} placeholder="CEO" /></label>
        <label className="field"><span>Founder email</span><input name="email" type="email" required maxLength={200} /></label>
        <label className="field"><span>Language</span>
          <select name="language" defaultValue="en"><option value="en">English</option><option value="de">German</option><option value="es">Spanish</option><option value="pt">Portuguese</option><option value="fr">French</option></select>
        </label>
        <label className="field"><span>How they reached ULC</span>
          <select name="source" defaultValue="referral">{["referral", "website", "linkedin", "instagram", "email", "other"].map((s) => <option key={s} value={s}>{s}</option>)}</select>
        </label>
        <label className="field"><span>Referred by (optional)</span><input name="referrer" maxLength={120} /></label>
      </div>
      <label className="check"><input type="checkbox" name="synthetic" defaultChecked={!realOpen} disabled={!realOpen} />
        {!realOpen && <input type="hidden" name="synthetic" value="on" />}
        <span>Test data (a made-up founder). {realOpen ? "" : "Required until the privacy notice is approved."}</span>
      </label>
      {state?.error && <div className="error" role="alert">{state.error}</div>}
      <div><button className="btn btn-primary" type="submit" disabled={pending}>{pending ? "Creating…" : "Create founder"}</button></div>
    </form>
  );
}

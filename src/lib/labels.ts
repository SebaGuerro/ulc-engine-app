export const STAGE: Record<string, string> = {
  intake: "Intake", assessed_preliminary: "Preliminary assessment", assessed: "Assessed", interview_offered: "Interview offered",
  interviewed: "Interviewed", reassessed: "Reassessed", review_call_booked: "Review call booked", proposal_sent: "Proposal sent",
  client: "Client", g01_passed: "G01 passed", g02_passed: "G02 passed", declined: "Declined", closed: "Closed",
};

export const JOB_STATUS: Record<string, string> = {
  queued: "Waiting for the engine", running: "Running", waiting_answers: "Waiting for founder answers",
  done: "Done", failed: "Failed", blocked: "Blocked", cancelled: "Cancelled",
};

export const VISIBILITY: Record<string, { label: string; cls: string }> = {
  internal: { label: "ULC only", cls: "chip chip-warn" },
  founder: { label: "Founder can see once released", cls: "chip chip-b" },
  review: { label: "Reviewers", cls: "chip" },
};

/** Which tab a document kind belongs to on the client page. */
export const TAB_OF_KIND: Record<string, string> = {
  material: "materials", intake_answers: "materials", founder_message: "materials", open_questions: "materials",
  founder_report: "assessment", v75_internal: "assessment", v75_run_2: "assessment",
  interview_brief: "interview", transcript: "interview", founder_summary: "interview", call_brief: "interview", weakness_map: "interview",
  market_summary: "market", market_section: "market", market_delta: "market",
  campaign_calendar: "campaigns", bet_review: "campaigns",
};

export const TABS = [
  { id: "overview", label: "Overview" },
  { id: "materials", label: "Intake & materials" },
  { id: "assessment", label: "Assessment" },
  { id: "interview", label: "Interview" },
  { id: "market", label: "Market" },
  { id: "campaigns", label: "Campaigns" },
] as const;

export const fmtDate = (d: Date | string | null | undefined) =>
  d ? new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" }) : "—";

export const fmtSize = (n: number | null | undefined) => (n == null ? "" : n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);

import { Crosshair, ShieldCheck } from "lucide-react";
import type { TeamPerspective } from "@/context/CaptureContext";

export type PerspectivePage = "overview" | "captures" | "investigate" | "intelligence" | "posture";

const content: Record<PerspectivePage, Record<TeamPerspective, { title: string; description: string; steps: readonly [string, string, string] }>> = {
  overview: {
    blue: { title: "Prioritize defensive work", description: "Turn the capture summary into a defensible order of operations without overstating encrypted or unobserved fields.", steps: ["Triage risk", "Compare flows", "Set priorities"] },
    red: { title: "Frame the assessment", description: "Map visible negotiation weaknesses into authorized validation hypotheses and decide what deserves controlled testing.", steps: ["Map endpoints", "Rank hypotheses", "Define validation"] },
  },
  captures: {
    blue: { title: "Build the evidence set", description: "Ingest trusted PCAP evidence, verify capture integrity, and choose the dataset for defensive review.", steps: ["Ingest evidence", "Confirm integrity", "Start assessment"] },
    red: { title: "Choose an authorized scenario", description: "Select captures from approved exercises and keep test evidence separated by scenario and source.", steps: ["Load approved data", "Select scenario", "Begin validation"] },
  },
  investigate: {
    blue: { title: "Prove each finding", description: "Follow every policy result back to packet references and preserve the observation needed for remediation.", steps: ["Trace packets", "Validate finding", "Preserve evidence"] },
    red: { title: "Develop test hypotheses", description: "Inspect visible negotiation details, define a controlled validation case, and record the resulting defensive signals.", steps: ["Inspect negotiation", "Build hypothesis", "Capture detections"] },
  },
  intelligence: {
    blue: { title: "Understand traffic behavior", description: "Review measured flow features, investigate anomalies, and improve the quality of the defensive baseline.", steps: ["Inspect features", "Review anomalies", "Tune baseline"] },
    red: { title: "Measure observer visibility", description: "Study the tunnel fingerprint and validate which behaviors are visible to authorized monitoring controls.", steps: ["Study fingerprint", "Predict visibility", "Validate monitoring"] },
  },
  posture: {
    blue: { title: "Drive remediation", description: "Group observed policy gaps by severity, assign the hardening action, and track the evidence after changes.", steps: ["Review severity", "Assign action", "Verify hardening"] },
    red: { title: "Plan controlled validation", description: "Use observed weaknesses to select a bounded test case and define the telemetry defenders should expect.", steps: ["Review exposure", "Select test case", "Note telemetry"] },
  },
};

export function PerspectiveBanner({ perspective, page, context }: { perspective: TeamPerspective; page: PerspectivePage; context?: string }) {
  const isRed = perspective === "red";
  const copy = content[page][perspective];
  const Icon = isRed ? Crosshair : ShieldCheck;
  const label = isRed ? "Red Team workspace" : "Blue Team workspace";

  return (
    <section className={`rounded-xl border p-4 ${isRed ? "border-critical/35 bg-critical/5" : "border-interactive/30 bg-interactive/5"}`} aria-label={`${label}: ${copy.title}`}>
      <div className="flex items-start gap-3">
        <div className={`rounded-lg p-2 ${isRed ? "bg-critical/15 text-critical" : "bg-interactive/15 text-interactive"}`}><Icon className="h-5 w-5" aria-hidden="true" /></div>
        <div className="min-w-0 flex-1">
          <p className={`text-xs font-semibold uppercase tracking-wider ${isRed ? "text-critical" : "text-interactive"}`}>{label}</p>
          <h2 className="mt-1 font-semibold">{copy.title}</h2>
          {context && <p className="mt-1 font-mono text-xs text-text-primary">Active evidence: {context}</p>}
          <p className="mt-1 text-sm text-text-secondary">{copy.description}</p>
          <div className="mt-3 flex flex-wrap gap-2">{copy.steps.map((step, index) => <span key={step} className="rounded-full border border-surface-feature bg-surface px-2.5 py-1 text-xs text-text-secondary">{index + 1}. {step}</span>)}</div>
          {isRed && <p className="mt-3 text-xs text-text-secondary">Scope: passive capture analysis for systems you are authorized to assess. Findings are test hypotheses, not proof of exploitability.</p>}
        </div>
      </div>
    </section>
  );
}

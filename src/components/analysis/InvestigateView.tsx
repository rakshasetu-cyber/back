"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { fetchCapture } from "@/services/api";
import type { AnalysisResult } from "@/lib/contracts";
import { FlowLabel, useCaptureAnalysis } from "./useCaptureAnalysis";
import { AnalysisErrorState, AnalysisLoadingState } from "./AnalysisState";
import { PerspectiveBanner } from "./PerspectiveBanner";
const card = "rounded-xl border border-surface-feature bg-surface p-5";

function signatureFn(analysis: AnalysisResult, endpoints: string) {
  return analysis.sessions
    .filter(flow => [flow.sourceIp, flow.destinationIp].sort().join("|") === endpoints && flow.selectedProposal)
    .map(flow => JSON.stringify(flow.selectedProposal?.transforms.map(t => `${t.type}:${t.id}:${t.keyLength}`).sort()))
    .sort();
}

export default function InvestigateView() {
  const { activeCapture, availableCaptures, data, analysis, query, teamPerspective } = useCaptureAnalysis();
  const [baseline, setBaseline] = useState("");
  const comparison = useQuery({ queryKey: ["capture-detail", baseline], queryFn: () => fetchCapture(baseline), enabled: !!baseline });
  useEffect(() => {
    if (!analysis || !window.location.hash) return;
    const target = document.getElementById(decodeURIComponent(window.location.hash.slice(1)));
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "center" });
      target.classList.add("target-highlight");
    }
  }, [analysis]);

  if (!activeCapture) return <div className={card}>No capture selected. <Link className="text-interactive" href="/captures">Upload a capture</Link> to begin.</div>;
  const isRed = teamPerspective === "red";
  const findings = data?.findings ?? [];

  return <div className="max-w-7xl space-y-6 pb-10">
    <div>
      <h1 className="text-2xl font-bold">{isRed ? "Exploit Evidence & Recon Data" : "Investigation Workspace"}</h1>
      <p className="mt-2 text-text-secondary">{isRed
        ? "Raw packet evidence for building attack chains and identifying exploitable negotiation parameters."
        : "Packet evidence, visible negotiation fields, and baseline comparison."
      }</p>
    </div>
    <PerspectiveBanner perspective={teamPerspective} page="investigate" />

    {query.isPending && <AnalysisLoadingState />}
    {query.isError && <AnalysisErrorState message={query.error.message} onRetry={() => void query.refetch()} />}
    {analysis && <>
      {/* Flow inventory */}
      <section className={card}>
        <h2 className="font-semibold">{isRed ? "Target flow inventory" : "Observed flow inventory"}</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-text-secondary">
              <tr>
                <th className="p-2">Endpoint pair</th>
                <th className="p-2">Protocol</th>
                <th className="p-2">Packet evidence</th>
                <th className="p-2">{isRed ? "Exposed proposal (attack surface)" : "Visible proposal"}</th>
              </tr>
            </thead>
            <tbody>{analysis.sessions.map(flow =>
              <tr id={`session-${flow.sessionId}`} key={flow.flowId} className="border-t border-surface-feature scroll-mt-24">
                <td className="p-2 font-mono">{flow.sourceIp} → {flow.destinationIp}</td>
                <td className="p-2"><FlowLabel {...flow} /></td>
                <td className="p-2">{flow.packetReferences.slice(0, 4).map(n => `pkt#${n}`).join(", ")}</td>
                <td className={`p-2 ${isRed && flow.assessment.violations.length ? "text-critical font-medium" : ""}`}>
                  {flow.selectedProposal
                    ? flow.selectedProposal.transforms.map(t => `T${t.type}:${t.id}${t.keyLength ? `/${t.keyLength}` : ""}`).join(" · ")
                    : "Encrypted / unavailable"
                  }
                  {isRed && flow.assessment.violations.length > 0 && " ⚠ WEAK"}
                </td>
              </tr>
            )}</tbody>
          </table>
        </div>
      </section>

      {/* Findings */}
      <section className={card}>
        <h2 className="font-semibold">{isRed ? "Validation hypotheses with evidence" : "Findings and raw evidence"}</h2>
        {findings.length ? findings.map(f => {
          const evidence = data?.evidence.find(e => e.id === f.evidenceId);
          return <details className="border-t border-surface-feature py-3 first:mt-3" key={f.id}>
            <summary className="cursor-pointer font-medium">
              {isRed ? `🎯 ${f.title} — ${f.severity}` : `${f.severity} · ${f.title} · ${evidence?.packetReferences?.join(", ")}`}
            </summary>
            <p className="mt-3 text-sm">{isRed
              ? `Test hypothesis: determine the practical impact of this observed condition in the authorized lab. ${f.description}`
              : f.description
            }</p>
            <p className="mt-2 text-sm text-text-secondary">{isRed
              ? `Mitigation (if defending): ${f.recommendation}`
              : f.recommendation
            }</p>
            <pre className="mt-3 max-h-56 overflow-auto whitespace-pre-wrap break-all rounded bg-background p-3 text-xs">{evidence?.rawObservation}</pre>
          </details>;
        }) : <p className="mt-3 text-sm text-text-secondary">{isRed
          ? "No exploitable conditions found in observable fields."
          : "No policy findings for observable fields."
        }</p>}
      </section>

      {/* Drift / Recon comparison */}
      <section className={card}>
        <h2 className="font-semibold">{isRed ? "Configuration change detection" : "Configuration drift"}</h2>
        <p className="mt-2 text-sm text-text-secondary">{isRed
          ? "Compare against a previous capture to detect if the target has changed their IKE configuration — useful for identifying when defenses are weakened or strengthened."
          : "Only selected, visible IKE transforms for matching endpoint pairs are compared. Missing observations are never treated as drift."
        }</p>
        <select className="mt-4 w-full rounded bg-surface-raised p-2" aria-label="Baseline capture" value={baseline} onChange={e => setBaseline(e.target.value)}>
          <option value="">Choose a baseline capture…</option>
          {availableCaptures.filter(c => c.id !== activeCapture.id && !c.legacy && c.status === "Completed").map(c =>
            <option value={c.id} key={c.id}>{c.name}</option>
          )}
        </select>
        {comparison.data?.analysis && <Drift current={analysis} baseline={comparison.data.analysis} isRed={isRed} />}
      </section>
    </>}
  </div>;
}

function Drift({ current, baseline, isRed }: { current: AnalysisResult; baseline: AnalysisResult; isRed: boolean }) {
  const keys = [...new Set(current.sessions.filter(f => f.protocol === "IKE").map(f => [f.sourceIp, f.destinationIp].sort().join("|")))];
  return <div className="mt-4 space-y-2 text-sm">{keys.length ? keys.map(key => {
    const a = signatureFn(current, key), b = signatureFn(baseline, key);
    const changed = a.length && b.length && JSON.stringify(a) !== JSON.stringify(b);
    const message = !a.length || !b.length
      ? "Insufficient visible negotiation data"
      : changed
        ? (isRed ? "⚠ Target changed IKE configuration — investigate for downgrade opportunity" : "Configuration drift: selected transforms differ")
        : (isRed ? "No configuration change detected — attack surface unchanged" : "No observed transform change");
    return <p key={key} className={changed && isRed ? "text-critical font-medium" : ""}>
      <span className="font-mono">{key.replace("|", " ↔ ")}</span> — {message}
    </p>;
  }) : <p>No IKE negotiations are available for comparison.</p>}</div>;
}

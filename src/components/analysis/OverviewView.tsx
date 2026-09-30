"use client";

import type React from "react";
import Link from "next/link";
import { Activity, ArrowRight, CheckCircle, FileSearch, ShieldAlert, Crosshair, Shield, TrendingUp } from "lucide-react";
import { useCaptureAnalysis } from "./useCaptureAnalysis";
import { AnalysisErrorState, AnalysisLoadingState } from "./AnalysisState";
import { PerspectiveBanner } from "./PerspectiveBanner";

const card = "rounded-xl border border-surface-feature bg-surface p-5";

export default function OverviewView() {
  const { activeCapture, setActiveCapture, availableCaptures, data, analysis, query, teamPerspective } = useCaptureAnalysis();
  if (!activeCapture) return <div className={card}>No capture selected. <Link className="text-interactive" href="/captures">Upload a capture</Link> to begin.</div>;
  const findings = data?.findings ?? [];
  const isRed = teamPerspective === "red";
  const scoreHistory = availableCaptures.filter(capture => capture.status === "Completed" && capture.securityScore !== null).sort((a,b)=>new Date(a.date).getTime()-new Date(b.date).getTime()).slice(-12);

  return <div className="max-w-7xl space-y-6 pb-10">
    <div>
      <h1 className="text-2xl font-bold">{isRed ? "Attack Surface Overview" : "Analysis Overview"}</h1>
      <p className="mt-2 text-text-secondary">{isRed
        ? "Reconnaissance summary — what an attacker can observe from this capture."
        : "A concise summary of what this capture actually reveals."
      }</p>
    </div>
    <PerspectiveBanner perspective={teamPerspective} page="overview" />
    {query.isPending && <AnalysisLoadingState />}
    {query.isError && <AnalysisErrorState message={query.error.message} onRetry={() => void query.refetch()} />}
    {activeCapture.legacy && <div className={`${card} text-warning`}>This is a legacy record. Reanalyse the original capture before relying on it.</div>}
    {activeCapture.analysisError && <div className={`${card} text-critical`}>{activeCapture.analysisError}</div>}
    {analysis && <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Metric icon={<Activity />} label="Packets examined" value={analysis.totalPackets.toLocaleString()} />
        <Metric icon={<FileSearch />} label="Observed flows" value={String(analysis.sessions.length)} />
        <Metric icon={isRed ? <Crosshair /> : <ShieldAlert />} label={isRed ? "Visible weaknesses" : "Policy findings"} value={String(findings.length)} />
        <Metric icon={isRed ? <Shield /> : <CheckCircle />} label={isRed ? "Weakest observed score" : "Automatic observed score"} value={activeCapture.securityScore === null ? "Unavailable" : `${activeCapture.securityScore}/100`} />
      </div>

      {/* Red Team: Attack surface banner */}
      {isRed && findings.length > 0 && <div className={`${card} border-critical/30 bg-critical/5`}>
        <h2 className="font-semibold text-critical flex items-center gap-2"><Crosshair className="h-4 w-4" /> Conditions worth authorized validation</h2>
        <p className="mt-2 text-sm text-text-secondary">These policy weaknesses are visible in IKE negotiation. Validate their practical impact in a controlled environment and capture the defensive telemetry produced.</p>
      </div>}

      <div className="grid gap-6 lg:grid-cols-5">
        <section className={`${card} lg:col-span-3`}>
          <h2 className="font-semibold">{isRed ? "Visible endpoints & protocols" : "What was observed"}</h2>
          <div className="mt-4 space-y-3">{analysis.sessions.map(flow =>
            <div key={flow.flowId} className="flex justify-between gap-3 border-t border-surface-feature pt-3 text-sm">
              <Link href={`/investigate#session-${encodeURIComponent(flow.sessionId)}`} className="font-mono hover:text-interactive">{flow.sourceIp} → {flow.destinationIp}</Link>
              <span>{flow.protocol} · {flow.packetCount} packets</span>
              <span className={flow.assessment.violations.length ? "text-warning" : "text-text-secondary"}>
                {isRed
                  ? (flow.assessment.violations.length ? `⚠ ${flow.assessment.violations.length} weak configs` : "No visible weakness")
                  : (flow.assessment.score === null ? "Not scored" : `${flow.assessment.score}/100`)
                }
              </span>
            </div>
          )}</div>
        </section>
        <section className={`${card} lg:col-span-2`}>
          <h2 className="font-semibold">{isRed ? "Validation priorities" : "Priority review"}</h2>
          {findings.length ? <div className="mt-4 space-y-3">{findings.slice(0, 3).map(f =>
            <div key={f.id}>
              <Link href={`/posture#finding-${encodeURIComponent(f.id)}`} className="text-sm font-medium hover:text-interactive">{isRed ? `🎯 ${f.title}` : f.title}</Link>
              <p className="text-xs text-text-secondary">{isRed ? `Observed condition: ${f.description}` : `${f.severity} · ${f.category}`}</p>
            </div>
          )}</div> : <p className="mt-3 text-sm text-text-secondary">{isRed ? "No validation candidates were found in visible fields." : "No policy violation was observed in visible IKE fields."}</p>}
        </section>
      </div>

      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="flex items-center gap-2 font-semibold"><TrendingUp className="h-4 w-4 text-[color:var(--motion-accent)]" />Observed score history</h2><p className="mt-1 text-sm text-text-secondary">Completed captures in chronological order. Scores cover observable IKE fields only.</p></div><Link href="/captures" className="text-sm font-medium text-interactive">Manage captures</Link></div>
        {scoreHistory.length > 1 ? <div className="mt-5 flex h-44 items-end gap-2 border-b border-surface-feature pb-2" aria-label="Capture score history">{scoreHistory.map(capture=><button type="button" onClick={()=>setActiveCapture(capture)} key={capture.id} className="group flex min-w-0 flex-1 flex-col items-center justify-end gap-2" title={`${capture.name}: ${capture.securityScore}/100 on ${new Date(capture.date).toLocaleString()}`}><span className="text-[10px] font-mono text-text-secondary opacity-0 transition-opacity group-hover:opacity-100">{capture.securityScore}</span><span className={`w-full max-w-12 rounded-t transition-[height,background-color] ${capture.id===activeCapture.id?'bg-[color:var(--motion-accent)]':capture.riskLevel==='High'?'bg-critical/65':capture.riskLevel==='Medium'?'bg-warning/65':'bg-success/65'}`} style={{height:`${Math.max(8,capture.securityScore ?? 0)}px`}}/><span className="w-full truncate text-center text-[9px] text-text-secondary">{new Date(capture.date).toLocaleDateString(undefined,{month:'short',day:'numeric'})}</span></button>)}</div> : <p className="mt-4 text-sm text-text-secondary">Analyse at least two captures to display a trend.</p>}
      </section>

      <section className={card}>
        <h2 className="font-semibold">{isRed ? "Reconnaissance limitations" : "Automatic scoring"}</h2>
        <p className="mt-2 text-sm text-text-secondary">{isRed
          ? "Only cleartext IKE_SA_INIT fields are visible. Encrypted payloads (CHILD_SA, PFS, authentication) cannot be assessed passively. A full attack would require active probing or MitM positioning."
          : "The score is calculated automatically after every upload or live capture from the lowest scored observed IKE negotiation. Full-tunnel security remains unknown: encrypted CHILD_SA settings, PFS, authentication, configured lifetime and tunnel mode are not inferred from this capture."
        }</p>
        {analysis.truncated && <p className="mt-2 text-sm text-warning">Capture processing was limited; results are partial.</p>}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className={card}>
          <div className="flex items-center justify-between gap-3"><h2 className="font-semibold">Continue analysis</h2><span className="text-xs text-text-secondary">Recommended next step</span></div>
          <p className="mt-2 text-sm text-text-secondary">Open the packet-level workspace with this capture already selected.</p>
          <Link href="/investigate" className="btn-primary mt-4 inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-semibold">Continue investigation <ArrowRight className="h-4 w-4" /></Link>
        </section>
        <section className={card}>
          <h2 className="font-semibold">Recent captures</h2>
          <div className="mt-3 space-y-2">{availableCaptures.filter(c=>c.id!==activeCapture.id).slice(0,3).map(capture=><Link href="/overview" onClick={()=>setActiveCapture(capture)} key={capture.id} className="flex items-center justify-between rounded-md border border-surface-feature px-3 py-2 text-sm hover:border-[color:var(--motion-accent)]"><span className="truncate font-mono">{capture.name}</span><span className={capture.riskLevel==="High"?"text-critical":"text-text-secondary"}>{capture.securityScore===null?"Unknown":`${capture.securityScore}/100`}</span></Link>)}</div>
          {availableCaptures.length <= 1 && <p className="mt-3 text-sm text-text-secondary">Add another capture to compare activity over time.</p>}
        </section>
      </div>
    </>}
  </div>;
}
function Metric({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) { return <div className={card}><div className="flex items-center gap-2 text-sm text-text-secondary">{icon}{label}</div><p className="mt-3 text-3xl font-semibold">{value}</p></div>; }

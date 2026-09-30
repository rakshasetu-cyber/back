"use client";

import { useEffect } from "react";
import Link from "next/link";
import { CheckCircle, ShieldAlert } from "lucide-react";
import { useCaptureAnalysis } from "./useCaptureAnalysis";
import { AnalysisErrorState, AnalysisLoadingState } from "./AnalysisState";
import { PerspectiveBanner } from "./PerspectiveBanner";
const card = "rounded-xl border border-surface-feature bg-surface p-5";
export default function PostureView() {
  const { activeCapture, data, analysis, query, teamPerspective } = useCaptureAnalysis();
  useEffect(()=>{
    if (!data || !window.location.hash) return;
    const target=document.getElementById(decodeURIComponent(window.location.hash.slice(1)));
    if(target){target.scrollIntoView({behavior:"smooth",block:"center"});target.classList.add("target-highlight");}
  },[data]);
  if (!activeCapture) return <div className={card}>No capture selected. <Link className="text-interactive" href="/captures">Upload a capture</Link> to begin.</div>;
  const findings=data?.findings??[];
  const buckets={High:findings.filter(f=>f.severity==="High"),Medium:findings.filter(f=>f.severity==="Medium"),Low:findings.filter(f=>f.severity==="Low")};
  const mode=teamPerspective==="red"?"Adversary validation priorities":"Defensive remediation";
  return <div className="max-w-7xl space-y-6 pb-10"><div><h1 className="text-2xl font-bold">Observed Security Posture</h1><p className="mt-2 text-text-secondary">{mode} for visible IKE negotiation fields. Full-tunnel posture is unknown.</p></div>
    <PerspectiveBanner perspective={teamPerspective} page="posture" />
    {query.isPending ? <AnalysisLoadingState /> : query.isError ? <AnalysisErrorState message={query.error.message} onRetry={()=>void query.refetch()} /> : <>
    <div className="grid gap-4 md:grid-cols-3">{(["High","Medium","Low"] as const).map(severity=><section className={card} key={severity}><p className="text-sm text-text-secondary">{severity} findings</p><p className={`mt-2 text-4xl font-semibold ${severity==="High"?"text-critical":severity==="Medium"?"text-warning":"text-success"}`}>{buckets[severity].length}</p></section>)}</div>
    <section className={card}><h2 className="font-semibold">{mode}</h2>{findings.length?<div className="mt-4 grid gap-4 md:grid-cols-2">{findings.map(f=><article id={`finding-${f.id}`} className="scroll-mt-24 rounded border border-surface-feature p-4" key={f.id}><div className="flex items-center gap-2"><ShieldAlert className="h-4 w-4 text-warning"/><p className="font-medium">{f.title}</p></div><p className="mt-2 text-sm text-text-secondary">{teamPerspective==="red"?`Visible negotiation condition: ${f.description}`:f.recommendation}</p><div className="mt-3 flex items-center justify-between gap-3"><p className="font-mono text-xs">{f.severity} · {f.category}</p>{f.sessionId&&<Link href={`/investigate#session-${encodeURIComponent(f.sessionId)}`} className="text-xs font-semibold text-interactive">Open evidence →</Link>}</div></article>)}</div>:<div className="mt-4 flex gap-3 text-sm text-text-secondary"><CheckCircle className="h-5 w-5 text-success"/>No policy violations were observed in available fields. This is not evidence of a secure tunnel.</div>}</section>
    {analysis&&<section className={card}><h2 className="font-semibold">Policy and coverage</h2><p className="mt-2 text-sm text-text-secondary">{analysis.sessions.filter(f=>f.assessment.score!==null).length} of {analysis.sessions.length} flows contained enough observable IKE data for local-policy checks. Current policy requires AES-{analysis.policy.minAesKeyLength} minimum and {analysis.policy.flagLegacyDh?"flags":"does not flag"} legacy DH groups.</p></section>}</>}
  </div>;
}

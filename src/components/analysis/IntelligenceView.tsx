"use client";

import type React from "react";
import Link from "next/link";
import { Activity, BrainCircuit, ChartNoAxesCombined, CircleAlert, Crosshair, Database, Eye, RotateCcw } from "lucide-react";
import { useCaptureAnalysis } from "./useCaptureAnalysis";
import { AnalysisErrorState, AnalysisLoadingState } from "./AnalysisState";
import { PerspectiveBanner } from "./PerspectiveBanner";
const card = "rounded-xl border border-surface-feature bg-surface p-5";

export default function IntelligenceView() {
  const { activeCapture, analysis, query, teamPerspective } = useCaptureAnalysis();
  if (!activeCapture) return <div className={card}>No capture selected. <Link className="text-interactive" href="/captures">Upload a capture</Link> to begin.</div>;
  const isRed = teamPerspective === "red";
  const predictions = analysis?.ml.predictions ?? [];
  const totalBytes = analysis?.sessions.reduce((sum, flow) => sum + flow.byteCount, 0) ?? 0;
  const retransmissions = analysis?.sessions.reduce((sum, flow) => sum + flow.retransmissionCount, 0) ?? 0;
  const entropyValues = analysis?.sessions.flatMap(flow => flow.avgEntropy === null ? [] : [flow.avgEntropy]) ?? [];
  const averageEntropy = entropyValues.length ? entropyValues.reduce((sum, value) => sum + value, 0) / entropyValues.length : null;
  const protocols = analysis ? [...new Set(analysis.sessions.map(flow => flow.protocol))].join(" · ") || "None observed" : "—";

  return <div className="max-w-7xl space-y-6 pb-10">
    <div>
      <h1 className="text-2xl font-bold">{isRed ? "Adversarial Traffic Analysis" : "Traffic Intelligence"}</h1>
      <p className="mt-2 text-text-secondary">{isRed
        ? "Analyze traffic patterns to identify tunneling opportunities, covert channels, and evasion techniques."
        : "Flow measurements and optional model output; rule findings stay separate."
      }</p>
      <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-surface-feature bg-surface px-3 py-1.5 text-xs"><Database className="h-3.5 w-3.5 text-[color:var(--motion-accent)]" /><span className="text-text-secondary">Active PCAP</span><span className="max-w-[32rem] truncate font-mono font-semibold">{activeCapture.name}</span></div>
    </div>
    <PerspectiveBanner perspective={teamPerspective} page="intelligence" context={`${activeCapture.name} · ${activeCapture.checksum.slice(0, 18)}…`} />

    {query.isPending ? <AnalysisLoadingState /> : query.isError ? <AnalysisErrorState message={query.error.message} onRetry={() => void query.refetch()} /> : analysis ? <>
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5" aria-label="Active capture traffic measurements">
        <IntelligenceMetric icon={<Activity />} label="Packets" value={analysis.totalPackets.toLocaleString()} />
        <IntelligenceMetric icon={<ChartNoAxesCombined />} label="Directional flows" value={analysis.sessions.length.toLocaleString()} />
        <IntelligenceMetric icon={<Database />} label="Observed bytes" value={formatBytes(totalBytes)} />
        <IntelligenceMetric icon={<RotateCcw />} label="Retransmissions" value={retransmissions.toLocaleString()} />
        <IntelligenceMetric icon={<CircleAlert />} label="Average entropy" value={averageEntropy === null ? "Unavailable" : averageEntropy.toFixed(3)} />
      </section>

      <div className="rounded-lg border border-surface-feature bg-surface/70 px-4 py-3 text-sm"><span className="text-text-secondary">Capture fingerprint:</span> <span className="ml-2 font-mono">{protocols}</span><span className="mx-2 text-surface-feature">•</span><span className="text-text-secondary">{activeCapture.source}</span></div>

      <div className="grid gap-4 md:grid-cols-3">
        <section className={card}>
          <BrainCircuit className="text-interactive" />
          <h2 className="mt-3 font-semibold">{isRed ? "Evasion model" : "Model status"}</h2>
          <p className="mt-2 text-sm text-text-secondary">{isRed
            ? (analysis.ml.available ? `Model ${analysis.ml.modelVersion} active — can identify if your traffic blends with normal baseline.` : "No model available. Defenders have not trained a baseline yet.")
            : (analysis.ml.available ? `Model ${analysis.ml.modelVersion} is available for this capture.` : `${analysis.ml.reason} This model status is shared across all captures.`)
          }</p>
        </section>
        <section className={card}>
          {isRed ? <Eye className="text-critical" /> : <ChartNoAxesCombined className="text-interactive" />}
          <h2 className="mt-3 font-semibold">{isRed ? "Traffic fingerprint" : "Flow features"}</h2>
          <p className="mt-2 text-sm text-text-secondary">{isRed
            ? `${analysis.sessions.length} flows with measurable fingerprints. These patterns can reveal VPN tunnel characteristics to a passive observer.`
            : `${analysis.sessions.length} directional flows with timing, size, entropy and retransmission measurements.`
          }</p>
        </section>
        <section className={card}>
          {isRed ? <Crosshair className="text-critical" /> : <CircleAlert className="text-warning" />}
          <h2 className="mt-3 font-semibold">{isRed ? "Stealth assessment" : "Interpretation"}</h2>
          <p className="mt-2 text-sm text-text-secondary">{isRed
            ? "Anomalous flows stand out to defenders. Flows marked 'within baseline' are harder to detect."
            : "Model output identifies unusual behaviour, not malicious intent or a security verdict."
          }</p>
        </section>
      </div>

      {/* Model output */}
      {analysis.ml.available ? <section className={card}>
        <h2 className="font-semibold">{isRed ? "Detection risk per flow" : "Model output"}</h2>
        {predictions.map(p => <div className="mt-3 border-t border-surface-feature pt-3" key={p.flowId}>
          <p className="font-mono text-sm">
            {p.flowId} · anomaly score {p.anomalyScore.toFixed(3)} · {isRed
              ? (p.isAnomaly ? "⚠ HIGH DETECTION RISK — this flow is flagged as unusual" : "✓ Low detection risk — blends with baseline")
              : (p.isAnomaly ? "unusual" : "within baseline")
            }
          </p>
          {p.predictedClass && <p className="mt-1 text-sm">
            {isRed ? `Classified as: ${p.predictedClass} — ` : `Class: ${p.predictedClass}; `}
            vote share {((p.confidence || 0) * 100).toFixed(1)}%
          </p>}
          <p className="mt-1 text-xs text-text-secondary">{isRed
            ? `Distinguishing features (visible to defenders): ${p.mainFactors.join("; ")}`
            : p.mainFactors.join("; ")
          }</p>
        </div>)}
      </section> : <section className={card}>
        <h2 className="font-semibold">{isRed ? "No defender model detected" : "Model unavailable"}</h2>
        <p className="mt-2 text-sm text-text-secondary">{isRed
          ? "The target has not trained a baseline model. All traffic patterns are equally unmonitored."
          : "Train a model from independent, labelled capture scenarios in the Lab. The app intentionally does not guess traffic classes or confidence values."
        }</p>
      </section>}

      {/* Flow features */}
      <section className={card}>
        <h2 className="font-semibold">{isRed ? "Observable traffic fingerprints" : "Measured flow features"}</h2>
        {isRed && <p className="mt-2 text-sm text-text-secondary">These measurements are available to passive monitoring controls. Use them in authorized validation to understand which tunnel behaviors create useful defensive signals.</p>}
        {analysis.sessions.map(flow =>
          <details className="border-t border-surface-feature py-3 first:mt-3" key={flow.flowId}>
            <summary className="cursor-pointer font-mono text-sm">{flow.protocol} · {flow.sourceIp} → {flow.destinationIp}</summary>
            <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-4">
              {Object.entries(flow.features).map(([name, value]) =>
                <div key={name}>
                  <dt className="text-text-secondary">{name}</dt>
                  <dd>{Number(value).toFixed(3)}</dd>
                </div>
              )}
            </dl>
            <Link href={`/investigate#session-${encodeURIComponent(flow.sessionId)}`} className="mt-3 inline-flex text-xs font-semibold text-interactive">Open packet evidence →</Link>
          </details>
        )}
      </section>
    </> : <AnalysisErrorState message="The capture returned no analysis data." />}
  </div>;
}

function IntelligenceMetric({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return <div className="rounded-xl border border-surface-feature bg-surface p-4"><div className="flex items-center gap-2 text-[color:var(--motion-accent)]">{icon}<span className="text-xs text-text-secondary">{label}</span></div><p className="mt-2 truncate font-mono text-xl font-semibold" title={value}>{value}</p></div>;
}

function formatBytes(value: number) {
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / (1024 * 1024)).toFixed(2)} MB`;
}

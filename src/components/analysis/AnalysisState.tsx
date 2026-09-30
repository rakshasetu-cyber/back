import { AlertTriangle, Loader2 } from "lucide-react";

const card = "rounded-xl border border-surface-feature bg-surface p-5";

export function AnalysisLoadingState() {
  return (
    <div className={`${card} flex items-center gap-3`} role="status" aria-live="polite">
      <Loader2 className="h-5 w-5 shrink-0 animate-spin text-[color:var(--motion-accent)]" aria-hidden="true" />
      <div>
        <p className="font-medium">Loading capture analysis…</p>
        <p className="mt-1 text-sm text-text-secondary">Findings and scores will appear when the selected capture is ready.</p>
      </div>
    </div>
  );
}

export function AnalysisErrorState({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <div className={`${card} flex items-start gap-3 border-critical/50`} role="alert">
      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-critical" aria-hidden="true" />
      <div className="flex-1">
        <p className="font-medium">Analysis could not be loaded</p>
        <p className="mt-1 text-sm text-text-secondary">{message || "Refresh the page or select the capture again."}</p>
        {onRetry && <button type="button" onClick={onRetry} className="mt-3 rounded border border-critical/40 px-3 py-1.5 text-xs font-semibold text-critical hover:bg-critical/10">Try again</button>}
      </div>
    </div>
  );
}

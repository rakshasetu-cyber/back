import { getDb } from './db';
import type { CaptureRow, AnalysisResult } from './contracts';
import type { Finding, Evidence } from '@/types';
export function publicCapture(row: CaptureRow) {
  const { filePath: _filePath, telemetry: _telemetry, ...capture } = row;
  void _filePath; void _telemetry;
  const legacy = row.engineVersion !== 3;
  // Derive this again from stored evidence so captures analysed before automatic
  // scoring was introduced immediately receive a score too.
  const scores = row.telemetry ? (() => {
    try {
      const analysis = JSON.parse(row.telemetry) as AnalysisResult;
      return analysis.sessions.flatMap(session => session.assessment.score === null ? [] : [session.assessment.score]);
    } catch { return []; }
  })() : [];
  const automaticScore = scores.length ? Math.min(...scores) : row.securityScore < 0 ? null : row.securityScore;
  const automaticRisk = automaticScore === null ? 'Unknown' : automaticScore < 50 ? 'High' : automaticScore < 80 ? 'Medium' : 'Low';
  return { ...capture, securityScore: legacy ? null : automaticScore, riskLevel: legacy ? 'Unknown' : automaticRisk, legacy,
    analysisError: legacy ? 'Legacy results are unverified. Reanalyse the original file.' : row.analysisError };
}
export function getCaptureDetail(id: string) {
  const db = getDb();
  const row = db.prepare('SELECT * FROM captures WHERE id=?').get(id) as CaptureRow | undefined;
  if (!row) return null;
  const analysis: AnalysisResult | null = row.engineVersion === 3 && row.telemetry ? JSON.parse(row.telemetry) : null;
  const findings = analysis ? db.prepare('SELECT * FROM findings WHERE captureId=?').all(id) as Finding[] : [];
  const evidence = findings.map(f => {
    const e = db.prepare('SELECT * FROM evidence WHERE id=?').get(f.evidenceId) as Omit<Evidence,'packetReferences'> & { packetReferences: string };
    return { ...e, packetReferences: JSON.parse(e.packetReferences) as string[] };
  });
  return { capture: publicCapture(row), analysis, findings, evidence,
    sessions: (analysis?.sessions || []).map(s => ({ id: s.sessionId, captureId: id, sourceIp: s.sourceIp, destinationIp: s.destinationIp, ikeVersion: s.ikeVersion, securityAssociations: [] })), aiClassifications: [] };
}

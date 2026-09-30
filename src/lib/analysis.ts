import { execFile } from 'child_process';
import { promisify } from 'util';
import { randomUUID } from 'crypto';
import path from 'path';
import fs from 'fs';
import { getDb } from './db';
import { getSettings } from './settings';
import { assessFlow } from './assessment';
import type { AnalysisResult, CaptureRow, ModelResult, Telemetry } from './contracts';
const execute = promisify(execFile);
const running = new Set<string>();
export const python = process.env.RAKSHASETU_PYTHON || (fs.existsSync(path.join(process.cwd(), '.venv', 'Scripts', 'python.exe')) ? path.join(process.cwd(), '.venv', 'Scripts', 'python.exe') : 'python');
export async function runScapyParser(filePath: string): Promise<Telemetry> {
  const { stdout } = await execute(python, [path.join(process.cwd(), 'scripts', 'pcap_parser.py'), filePath, String(getSettings().maxPackets)], { timeout: 120000, maxBuffer: 32*1024*1024 });
  const result = JSON.parse(stdout) as Telemetry & { error?: string };
  if (!result.success || !Array.isArray(result.sessions)) throw new Error(result.error || 'Invalid parser result');
  return result;
}
export function clearAnalysis(captureId: string) {
  const db = getDb();
  db.prepare('DELETE FROM evidence WHERE id IN (SELECT evidenceId FROM findings WHERE captureId=?)').run(captureId);
  db.prepare('DELETE FROM ai_classifications WHERE targetId IN (SELECT id FROM sessions WHERE captureId=?)').run(captureId);
  db.prepare('DELETE FROM findings WHERE captureId=?').run(captureId);
  db.prepare('DELETE FROM sessions WHERE captureId=?').run(captureId);
}
export async function analyzeCapture(captureId: string): Promise<void> {
  const db = getDb();
  const capture = db.prepare('SELECT * FROM captures WHERE id=?').get(captureId) as CaptureRow | undefined;
  if (!capture) throw new Error('Capture not found');
  if (running.has(captureId)) throw new Error('Capture analysis is already running');
  running.add(captureId);
  db.prepare("UPDATE captures SET status='Processing',analysisError=NULL WHERE id=?").run(captureId);
  try {
    if (!capture.filePath || !fs.existsSync(capture.filePath)) throw new Error('Original capture file is unavailable. Upload it again.');
    const parsed = await runScapyParser(capture.filePath);
    const policy = getSettings();
    let ml: ModelResult = { available: false, reason: 'No trained model installed. Training requires labelled independent capture scenarios.' };
    const modelPath = process.env.RAKSHASETU_MODEL_PATH || path.join(process.cwd(), 'ml', 'model.json');
    if (fs.existsSync(/* turbopackIgnore: true */ modelPath)) {
      try {
        const result = await execute(python, [path.join(process.cwd(), 'ml', 'inference.py'), modelPath, capture.filePath, String(policy.maxPackets)], { timeout: 120000, maxBuffer: 16*1024*1024 });
        ml = JSON.parse(result.stdout) as ModelResult;
      } catch { ml = { available: false, reason: 'Model inference failed; rule results remain available.' }; }
    }
    const analysis: AnalysisResult = { ...parsed, policy, ml, sessions: parsed.sessions.map(flow => ({ ...flow, sessionId: randomUUID(), assessment: assessFlow(flow, policy) })) };
    db.transaction(() => {
      clearAnalysis(captureId);
      for (const flow of analysis.sessions) {
        db.prepare('INSERT INTO sessions (id,captureId,sourceIp,destinationIp,ikeVersion) VALUES (?,?,?,?,?)').run(flow.sessionId, captureId, flow.sourceIp, flow.destinationIp, flow.ikeVersion);
        for (const finding of flow.assessment.violations) {
          const evidenceId = randomUUID();
          const refs = flow.proposalPacket ? [flow.proposalPacket] : flow.packetReferences.slice(0,1);
          db.prepare('INSERT INTO evidence (id,type,description,confidence,packetReferences,rawObservation) VALUES (?,?,?,?,?,?)').run(evidenceId, 'Packet', finding.description, 100, JSON.stringify(refs.map(n => `pkt#${n}`)), JSON.stringify({ scope: flow.assessment.scope, proposal: flow.selectedProposal, hex: flow.sampleHex }));
          db.prepare('INSERT INTO findings (id,captureId,sessionId,severity,category,title,description,recommendation,evidenceId,isPolicyViolation) VALUES (?,?,?,?,?,?,?,?,?,?)').run(randomUUID(), captureId, flow.sessionId, finding.severity, finding.category, finding.title, finding.description, finding.recommendation, evidenceId, 1);
        }
      }
      // This score covers only observable IKE negotiation fields.  Use the lowest
      // scored IKE flow so one weak negotiation cannot be hidden by stronger ones.
      const observedScores = analysis.sessions.flatMap(session =>
        session.assessment.score === null ? [] : [session.assessment.score]
      );
      const observedScore = observedScores.length ? Math.min(...observedScores) : -1;
      const risk = observedScore < 0 ? 'Unknown' : observedScore < 50 ? 'High' : observedScore < 80 ? 'Medium' : 'Low';
      db.prepare("UPDATE captures SET status='Completed',securityScore=?,riskLevel=?,sessions=?,securityAssociations=?,packetCount=?,engineVersion=3,analysisError=NULL,telemetry=? WHERE id=?")
        .run(observedScore, risk, analysis.sessions.length, analysis.sessions.filter(s => s.protocol !== 'IKE').length, parsed.totalPackets, JSON.stringify(analysis), captureId);
    })();
  } catch (error) {
    db.transaction(() => {
      clearAnalysis(captureId);
      db.prepare("UPDATE captures SET status='Failed',securityScore=-1,riskLevel='Unknown',sessions=0,securityAssociations=0,engineVersion=3,telemetry=NULL,analysisError=? WHERE id=?")
        .run(error instanceof Error ? error.message.slice(0,1500) : 'Analysis failed', captureId);
    })();
    throw error;
  } finally { running.delete(captureId); }
}

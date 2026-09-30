export interface Transform { type: number; id: number; keyLength: number | null }
export interface Proposal { number: number; protocolId: number; transforms: Transform[] }
export interface ParsedFlow {
  flowId: string; sourceIp: string; destinationIp: string; protocol: 'IKE' | 'ESP' | 'AH';
  ikeVersion: 'IKEv1' | 'IKEv2' | 'Unknown'; packetCount: number; byteCount: number;
  spis: string[]; ikeSpis: string[]; packetReferences: number[]; sampleHex: string;
  selectedProposal: Proposal | null; proposalPacket: number | null; proposalCount: number;
  negotiationFailureCount: number; retransmissionCount: number; natT: boolean;
  avgEntropy: number | null; avgPacketSize: number; features: Record<string, number>;
}
export interface Telemetry {
  success: boolean; parserVersion: string; scapyVersion: string; totalPackets: number; totalBytes: number;
  truncated: boolean; warnings: string[]; limitations: string[];
  ipsecTelemetry: { ikePackets: number; espPackets: number; ahPackets: number; natKeepalives: number; malformedPackets: number };
  sessions: ParsedFlow[];
}
export interface Assessment {
  scope: string; score: number | null; observedChecks: number; unknownFields: string[];
  violations: { title: string; description: string; severity: 'High' | 'Medium' | 'Low'; category: string; recommendation: string }[];
}
export interface FlowAnalysis extends ParsedFlow { assessment: Assessment; sessionId: string }
export interface AnalysisResult extends Omit<Telemetry, 'sessions'> {
  sessions: FlowAnalysis[]; policy: EngineSettings; ml: ModelResult;
}
export interface ModelResult {
  available: boolean; reason?: string; modelVersion?: string;
  predictions?: { flowId: string; predictedClass: string | null; confidence: number | null; anomalyScore: number; isAnomaly: boolean; mainFactors: string[] }[];
}
export interface EngineSettings { minAesKeyLength: 128 | 256; flagLegacyDh: boolean; maxPackets: number; maxUploadMb: number }
export interface CaptureRow {
  id: string; name: string; date: string; sizeBytes: number; packetCount: number; source: string;
  status: 'Completed' | 'Processing' | 'Failed' | 'Cancelled'; securityScore: number;
  riskLevel: 'High' | 'Medium' | 'Low' | 'Unknown'; sessions: number; securityAssociations: number;
  checksum: string; filePath: string | null; engineVersion: number; isDemo: number; analysisError: string | null; telemetry: string | null;
}

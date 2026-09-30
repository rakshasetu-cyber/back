export type RiskLevel = "High" | "Medium" | "Low" | "Unknown";
export type Status = "Pass" | "Fail" | "Unknown" | "Not applicable" | "Not tested";

export interface Capture {
  id: string;
  name: string;
  date: string;
  sizeBytes: number;
  packetCount: number;
  source: string;
  status: "Completed" | "Processing" | "Failed" | "Cancelled";
  securityScore: number | null;
  legacy?: boolean;
  isDemo?: number;
  analysisError?: string | null;
  riskLevel: RiskLevel;
  sessions: number;
  securityAssociations: number;
  checksum: string;
}

export interface SecurityAssociation {
  id: string;
  spi: string;
  direction: "Inbound" | "Outbound";
  protocol: "ESP" | "AH" | "IKE" | "Mixed" | "Unknown";
  mode: "Tunnel" | "Transport" | "Unknown";
  encryptionAlgorithm: string;
  encryptionKeyLength: number;
  encryptionMode: "GCM" | "CBC" | "N/A";
  integrityAlgorithm: string;
  pfsEnabled: boolean;
  dhGroup: string | number;
  lifetimeSeconds: number;
}

export interface Session {
  id: string;
  captureId: string;
  sourceIp: string;
  destinationIp: string;
  ikeVersion: "IKEv1" | "IKEv2" | "Unknown";
  securityAssociations: SecurityAssociation[];
}

export interface Finding {
  id: string;
  captureId: string;
  sessionId?: string;
  severity: RiskLevel;
  category: string; // e.g., "Cipher strength", "PFS", "Replay protection", "Key lifetime", "Metadata exposure"
  title: string;
  description: string;
  recommendation: string;
  evidenceId: string; // link to Evidence
  isPolicyViolation: boolean;
}

export interface Evidence {
  id: string;
  type: "Packet" | "Configuration" | "AI Inference" | "Unknown";
  description: string;
  confidence: number; // 0-100
  packetReferences?: string[];
  rawObservation?: string;
}

export interface AIClassification {
  id: string;
  targetId: string; // links to SA or Session
  predictedClass: string; // e.g., "VoIP", "Web", "Video"
  confidence: number; // 0-100
  explanation: string;
  modelType: string;
  modelVersion: string;
}

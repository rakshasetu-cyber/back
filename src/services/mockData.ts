import { Capture, Finding } from "@/types";

export const defaultCapture: Capture = {
  id: "cap-demo-01",
  name: "Demo_Capture_01.pcap",
  date: new Date().toISOString(),
  sizeBytes: 1048576 * 15.4, // 15.4 MB
  packetCount: 14520,
  source: "eth0 (Live Demo)",
  status: "Completed",
  securityScore: 72,
  riskLevel: "Medium",
  sessions: 1,
  securityAssociations: 2,
  checksum: "sha256:8f434346648f6b96df89dda901c5176b10a6d83961dd3c1ac88b59b2dc327aa4"
};

export const weakCapture: Capture = {
  id: "cap-weak-01",
  name: "Weak_VPN_Sample.pcap",
  date: new Date().toISOString(),
  sizeBytes: 1048576 * 5.2,
  packetCount: 3120,
  source: "File Upload",
  status: "Completed",
  securityScore: 35,
  riskLevel: "High",
  sessions: 1,
  securityAssociations: 2,
  checksum: "sha256:1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8s9t0u1v2w3x4y5z"
};

export const secureCapture: Capture = {
  id: "cap-secure-01",
  name: "Secure_VPN_Sample.pcap",
  date: new Date().toISOString(),
  sizeBytes: 1048576 * 22.8,
  packetCount: 45000,
  source: "File Upload",
  status: "Completed",
  securityScore: 92,
  riskLevel: "Low",
  sessions: 2,
  securityAssociations: 4,
  checksum: "sha256:a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8s9t0u1v2w3x4y5z"
};

// --- Dummy specific findings for the Weak Capture ---
export const weakFindings: Finding[] = [
  {
    id: "find-w1",
    captureId: weakCapture.id,
    severity: "High",
    category: "Cipher strength",
    title: "Weak Encryption Algorithm Detected",
    description: "AES-CBC with 128-bit key length is used without an explicit strong HMAC.",
    recommendation: "Upgrade to AES-GCM 256-bit or AES-CBC 256-bit with SHA-256/384 HMAC.",
    evidenceId: "ev-w1",
    isPolicyViolation: true,
  },
  {
    id: "find-w2",
    captureId: weakCapture.id,
    severity: "High",
    category: "PFS",
    title: "Perfect Forward Secrecy Disabled",
    description: "No fresh DH exchange observed during IKE CHILD_SA rekey.",
    recommendation: "Enable PFS on the VPN gateway using DH Group 14 or higher.",
    evidenceId: "ev-w2",
    isPolicyViolation: true,
  },
  {
    id: "find-w3",
    captureId: weakCapture.id,
    severity: "Medium",
    category: "DH Group",
    title: "Legacy DH Group 2 In Use",
    description: "Diffie-Hellman Group 2 (1024-bit MODP) is considered cryptographically weak against state-level actors.",
    recommendation: "Migrate to DH Group 14 (2048-bit), Group 19 (ECP 256), or higher.",
    evidenceId: "ev-w3",
    isPolicyViolation: true,
  }
];

// --- Dummy specific findings for Default Capture ---
export const defaultFindings: Finding[] = [
  {
    id: "find-d1",
    captureId: defaultCapture.id,
    severity: "Medium",
    category: "Key lifetime",
    title: "Extended SA Lifetime",
    description: "Observed CHILD_SA lifetime exceeds 8 hours (28800s).",
    recommendation: "Reduce Phase 2 lifetime to 1 hour (3600s) to limit key exposure.",
    evidenceId: "ev-d1",
    isPolicyViolation: false,
  }
];

export const demoStore = {
  captures: [defaultCapture, weakCapture, secureCapture],
  findings: [...weakFindings, ...defaultFindings]
};

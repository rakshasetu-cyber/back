/**
 * Deterministic scoring engine for IPsec VPN configuration assessment.
 * Computes a security score (0-100) based on cryptographic parameters.
 */

export interface ScoringConfig {
  encryptionAlgorithm: string;
  encryptionKeyLength: number;
  encryptionMode: string;
  integrityAlgorithm: string;
  pfsEnabled: boolean;
  dhGroup: string | number;
  lifetimeSeconds: number;
  vpnMode: string;
}

export interface SimulatorInput {
  vpnMode: "Tunnel" | "Transport";
  aesKeyLength: "128" | "256";
  cipherMode: "GCM" | "CBC";
  pfs: "On" | "Off";
  dhGroup: "Group 2" | "Group 14" | "Group 19";
}

export interface ScoringResult {
  score: number;
  riskLevel: "High" | "Medium" | "Low";
  outcomes: ScoringOutcome[];
}

export interface ScoringOutcome {
  type: "positive" | "negative";
  label: string;
  description: string;
}

/**
 * Score from simulator form inputs (UI-level).
 */
export function scoreFromSimulatorInput(input: SimulatorInput): ScoringResult {
  let baseScore = 50;
  const outcomes: ScoringOutcome[] = [];

  // Key length
  if (input.aesKeyLength === "256") {
    baseScore += 10;
    outcomes.push({ type: "positive", label: "Strong Key Length", description: "AES-256 provides robust encryption strength." });
  } else {
    outcomes.push({ type: "negative", label: "AES-128", description: "Meets the default 128-bit local key-length policy." });
  }

  // Cipher mode
  if (input.cipherMode === "GCM") {
    baseScore += 15;
    outcomes.push({ type: "positive", label: "Authenticated Encryption", description: "AES-GCM provides both confidentiality and integrity." });
  } else {
    outcomes.push({ type: "negative", label: "CBC Mode", description: "AES-CBC requires a separate HMAC for integrity protection." });
  }

  // PFS
  if (input.pfs === "On") {
    baseScore += 15;
    outcomes.push({ type: "positive", label: "PFS Active", description: "PFS activation limits key compromise blast radius." });
  } else {
    baseScore -= 5;
    outcomes.push({ type: "negative", label: "PFS Disabled", description: "Absence of Perfect Forward Secrecy continues to pose long-term exposure risk." });
  }

  // DH Group
  if (input.dhGroup === "Group 19") {
    baseScore += 10;
    outcomes.push({ type: "positive", label: "Strong DH Group", description: "ECP 256-bit provides next-gen key exchange security." });
  } else if (input.dhGroup === "Group 14") {
    baseScore += 5;
    outcomes.push({ type: "positive", label: "Standard DH Group", description: "2048-bit MODP meets current minimum requirements." });
  } else {
    baseScore -= 15;
    outcomes.push({ type: "negative", label: "Legacy DH Group", description: "Group 2 is rejected by this local simulation policy." });
  }

  // VPN Mode
  if (input.vpnMode === "Tunnel") {
    baseScore += 5;
    outcomes.push({ type: "positive", label: "Tunnel Mode", description: "Full packet encapsulation protects internal addressing." });
  }

  const score = Math.min(Math.max(baseScore, 0), 100);
  return {
    score,
    riskLevel: score >= 80 ? "Low" : score >= 50 ? "Medium" : "High",
    outcomes,
  };
}


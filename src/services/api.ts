/**
 * Type-safe API client for the Rakshasetu backend.
 */

import type { Capture, Finding, Session, Evidence, AIClassification } from "@/types";

const BASE = "/api";

async function apiFetch<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${url}`, {
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
    ...options,
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({ error: "Unknown error" }));
    throw new Error(errorBody.error || `API error ${res.status}`);
  }

  return res.json();
}

// --- Captures ---

export async function fetchCaptures(status?: string): Promise<Capture[]> {
  const params = status ? `?status=${encodeURIComponent(status)}` : "";
  const data = await apiFetch<{ captures: Capture[] }>(`/captures${params}`);
  return data.captures;
}

export async function fetchCapture(id: string): Promise<{
  capture: Capture; sessions: Session[]; findings: Finding[]; evidence: Evidence[];
  aiClassifications: AIClassification[]; analysis: import('@/lib/contracts').AnalysisResult | null;
}> { return apiFetch(`/captures/${encodeURIComponent(id)}`); }

export async function uploadCapture(file: File): Promise<Capture> {
  const formData = new FormData();
  formData.append("file", file);

  const res = await fetch(`${BASE}/captures`, {
    method: "POST",
    body: formData,
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({ error: "Upload failed" }));
    throw new Error(errorBody.error || `Upload error ${res.status}`);
  }

  const data = await res.json();
  return data.capture;
}

export async function createDemoCapture(options?: {
  name?: string;
  source?: string;
  sizeBytes?: number;
}): Promise<Capture> {
  const data = await apiFetch<{ capture: Capture }>("/captures", {
    method: "POST",
    body: JSON.stringify(options || {}),
  });
  return data.capture;
}

export async function deleteCapture(id: string): Promise<void> {
  await apiFetch(`/captures/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export async function renameCapture(id: string, name: string): Promise<Capture> {
  const data = await apiFetch<{ capture: Capture }>(`/captures/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify({ name }),
  });
  return data.capture;
}

// --- Findings ---

export async function fetchFindings(filters?: {
  captureId?: string;
  severity?: string;
  category?: string;
}): Promise<Finding[]> {
  const params = new URLSearchParams();
  if (filters?.captureId) params.set("captureId", filters.captureId);
  if (filters?.severity) params.set("severity", filters.severity);
  if (filters?.category) params.set("category", filters.category);

  const queryStr = params.toString();
  const data = await apiFetch<{ findings: Finding[] }>(`/findings${queryStr ? `?${queryStr}` : ""}`);
  return data.findings;
}

export async function fetchFinding(id: string): Promise<{
  finding: Finding;
  evidence: Evidence | null;
}> {
  return apiFetch(`/findings/${encodeURIComponent(id)}`);
}

// --- Sessions ---

export async function fetchSessions(captureId: string): Promise<Session[]> {
  const data = await apiFetch<{ sessions: Session[] }>(`/sessions?captureId=${encodeURIComponent(captureId)}`);
  return data.sessions;
}

// --- Evidence ---

export async function fetchEvidence(id: string): Promise<Evidence> {
  const data = await apiFetch<{ evidence: Evidence }>(`/evidence/${encodeURIComponent(id)}`);
  return data.evidence;
}

// --- Simulator ---

export interface SimulatorRequest {
  vpnMode: "Tunnel" | "Transport";
  aesKeyLength: "128" | "256";
  cipherMode: "GCM" | "CBC";
  pfs: "On" | "Off";
  dhGroup: "Group 2" | "Group 14" | "Group 19";
}

export interface SimulatorResponse {
  input: SimulatorRequest;
  prediction: {
    score: number;
    riskLevel: "High" | "Medium" | "Low";
    outcomes: {
      type: "positive" | "negative";
      label: string;
      description: string;
    }[];
  };
}

export async function simulateConfig(config: SimulatorRequest): Promise<SimulatorResponse> {
  return apiFetch("/simulator", {
    method: "POST",
    body: JSON.stringify(config),
  });
}

// --- Reports ---

export interface ReportOptions { sections: string[]; notes: string; perspective: "blue" | "red" }
export async function generateReport(captureId: string, format: "json" | "pdf" = "json", options?: ReportOptions): Promise<Blob> {
  const res = await fetch(`${BASE}/reports`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ captureId, format, ...options }),
  });

  if (!res.ok) {
    throw new Error("Failed to generate report");
  }

  return res.blob();
}

// --- Search ---

export interface SearchResult {
  captureId?: string;
  type: "capture" | "session" | "sa" | "finding";
  id: string;
  title: string;
  subtitle: string;
  href: string;
}

export async function globalSearch(query: string): Promise<SearchResult[]> {
  if (query.trim().length < 2) return [];
  const data = await apiFetch<{ results: SearchResult[] }>(`/search?q=${encodeURIComponent(query)}`);
  return data.results;
}

// --- Scapy ---

export interface ScapyTelemetry {
  available: boolean;
  captureId?: string;
  filePath?: string;
  scapyVersion: string;
  totalPackets?: number;
  totalBytes?: number;
  ipsecTelemetry?: {
    ikePackets: number;
    espPackets: number;
    ahPackets: number;
  };
  sessions?: {
    sourceIp: string;
    destinationIp: string;
    ikeVersion: string;
    packetCount: number;
    byteCount: number;
    avgEntropy: number;
    avgPacketSize: number;
    predictedClass: string;
    classExplanation: string;
    spis: string[];
    ikeSpis: string[];
    sampleHex: string;
  }[];
}

export async function fetchScapyTelemetry(captureId: string): Promise<ScapyTelemetry> {
  return apiFetch<ScapyTelemetry>(`/scapy?captureId=${encodeURIComponent(captureId)}`);
}


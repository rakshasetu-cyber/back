"use client";

import { useQuery } from "@tanstack/react-query";
import { useCapture } from "@/context/CaptureContext";
import { fetchCapture } from "@/services/api";

export function useCaptureAnalysis() {
  const capture = useCapture();
  const query = useQuery({
    queryKey: ["capture-detail", capture.activeCapture?.id],
    queryFn: () => fetchCapture(capture.activeCapture!.id),
    enabled: !!capture.activeCapture,
  });
  return { ...capture, query, data: query.data, analysis: query.data?.analysis };
}

export function FlowLabel({ protocol, ikeVersion, spis, ikeSpis }: { protocol: string; ikeVersion: string; spis: string[]; ikeSpis: string[] }) {
  return <span className="font-mono text-xs">{protocol}{ikeVersion !== "Unknown" ? ` · ${ikeVersion}` : ""}<br />{spis.join(", ") || ikeSpis[0] || "No SPI observed"}</span>;
}

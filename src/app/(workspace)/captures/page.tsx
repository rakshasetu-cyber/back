"use client";

import { useMemo, useState, useRef } from "react";
import Link from "next/link";
import { PerspectiveBanner } from "@/components/analysis/PerspectiveBanner";
import { useCapture } from "@/context/CaptureContext";
import {
  Shield,
  ShieldAlert,
  UploadCloud,
  Database,
  Activity,
  CheckCircle,
  Loader2,
  Trash2,
  RefreshCw,
  FileCheck,
  ArrowRight,
  FileText,
  Save,
  Search,
} from "lucide-react";

export default function CapturesPage() {
  const {
    activeCapture,
    setActiveCapture,
    availableCaptures,
    isLoading,
    refreshCaptures,
    upload,
    createDemo,
    deleteCap,
    renameCap,
    teamPerspective,
  } = useCapture();

  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [libraryQuery, setLibraryQuery] = useState("");
  const [librarySort, setLibrarySort] = useState<"newest" | "risk" | "name">("newest");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const visibleCaptures = useMemo(() => {
    const query = libraryQuery.trim().toLowerCase();
    return availableCaptures
      .filter(capture => !query || [capture.name, capture.source, capture.riskLevel].some(value => value.toLowerCase().includes(query)))
      .sort((a, b) => librarySort === "name"
        ? a.name.localeCompare(b.name)
        : librarySort === "risk"
          ? ({ High: 0, Medium: 1, Low: 2, Unknown: 3 }[a.riskLevel] - { High: 0, Medium: 1, Low: 2, Unknown: 3 }[b.riskLevel])
          : new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [availableCaptures, libraryQuery, librarySort]);

  const handleFileUpload = async (file: File) => {
    try {
      setIsUploading(true);
      setUploadError(null);
      await upload(file);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setIsUploading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleFileUpload(e.target.files[0]);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileUpload(e.dataTransfer.files[0]);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleLoadWeakSample = async () => {
    const existing = availableCaptures.find(
      (c) => !!c.isDemo && !c.legacy && c.name.toLowerCase().includes("weak")
    );
    if (existing) {
      setActiveCapture(existing);
    } else {
      setIsUploading(true);
      try {
        await createDemo({
          name: "vpn-weak-sample.pcap",
          source: "Demo Lab / Weak Profile",
        });
      } catch (error) {
        setUploadError(error instanceof Error ? error.message : "Sample creation failed");
      } finally {
        setIsUploading(false);
      }
    }
  };

  const handleLoadSecureSample = async () => {
    const existing = availableCaptures.find(
      (c) => !!c.isDemo && !c.legacy && c.name.toLowerCase().includes("secure")
    );
    if (existing) {
      setActiveCapture(existing);
    } else {
      setIsUploading(true);
      try {
        await createDemo({
          name: "vpn-secure-sample.pcap",
          source: "Demo Lab / Hardened Profile",
        });
      } catch (error) {
        setUploadError(error instanceof Error ? error.message : "Sample creation failed");
      } finally {
        setIsUploading(false);
      }
    }
  };

  const handleSyntheticCapture = async () => {
    setIsUploading(true);
    try {
      const timestamp = new Date().toISOString().replace(/[:.]/g, "-").slice(11, 19);
      await createDemo({
        name: `synthetic-${timestamp}.pcap`,
        source: "Synthetic demo",
      });
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : "Sample creation failed");
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 animate-in fade-in duration-500 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text-primary">Captures</h1>
          <p className="text-sm text-text-secondary mt-1">
            Manage and ingest PCAP/PCAPNG files for observed IPsec metadata analysis.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={handleLoadWeakSample}
            disabled={isUploading}
            className="flex items-center gap-2 px-3.5 py-1.5 bg-surface-raised hover:bg-surface-feature text-text-primary rounded-md text-xs font-medium transition-colors border border-transparent hover:border-surface-feature/50 disabled:opacity-50"
          >
            <ShieldAlert className="w-3.5 h-3.5 text-critical" />
            Legacy Demo
          </button>
          <button
            onClick={handleLoadSecureSample}
            disabled={isUploading}
            className="flex items-center gap-2 px-3.5 py-1.5 bg-surface-raised hover:bg-surface-feature text-text-primary rounded-md text-xs font-medium transition-colors border border-transparent hover:border-surface-feature/50 disabled:opacity-50"
          >
            <Shield className="w-3.5 h-3.5 text-success" />
            Modern Demo
          </button>
          <button
            onClick={handleSyntheticCapture}
            disabled={isUploading}
            className="btn-primary flex items-center gap-2 px-3.5 py-1.5 rounded-md text-xs font-medium disabled:opacity-50"
          >
            {isUploading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Activity className="w-3.5 h-3.5" />
            )}
            Generate Synthetic Sample
          </button>
          <button
            onClick={() => refreshCaptures()}
            title="Refresh capture list"
            className="p-2 bg-surface-raised hover:bg-surface-feature text-text-secondary hover:text-text-primary rounded-md transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      <PerspectiveBanner perspective={teamPerspective} page="captures" />

      {uploadError && (
        <div className="p-3 bg-critical/10 border border-critical/30 rounded-lg text-critical text-sm">
          {uploadError}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 flex flex-col gap-6">
          {/* File Upload Region */}
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept=".pcap,.pcapng,.cap,.dmp"
            className="hidden"
          />

          <div
            onClick={() => fileInputRef.current?.click()}
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            className={`bg-surface border-2 rounded-xl p-10 flex flex-col items-center justify-center border-dashed group transition-all duration-300 cursor-pointer relative overflow-hidden ${
              isDragging
                ? "border-interactive bg-interactive/5 scale-[1.01]"
                : "border-surface-raised hover:border-interactive"
            }`}
          >
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-0 h-1 bg-interactive group-hover:w-1/4 transition-all duration-300 ease-out rounded-b-full" />

            <div className="w-16 h-16 rounded-full bg-surface-raised flex items-center justify-center mb-4 group-hover:bg-interactive/20 transition-colors duration-300">
              {isUploading ? (
                <Loader2 className="w-8 h-8 text-interactive animate-spin" />
              ) : (
                <UploadCloud className="w-8 h-8 text-text-secondary group-hover:text-interactive transition-colors duration-300" />
              )}
            </div>

            <h3 className="text-lg font-medium text-text-primary mb-1">
              {isUploading ? "Analyzing Capture File..." : "Upload Capture File"}
            </h3>
            <p className="text-text-secondary text-sm mb-5 max-w-sm text-center">
              {isUploading
                ? "Parsing IKE/ESP payloads, extracting SPIs, evaluating cryptographic suites..."
                : "Drag and drop PCAP or PCAPNG files here, or click to browse. Real analysis pipeline runs automatically."}
            </p>

            <button
              type="button"
              disabled={isUploading}
              className="px-5 py-2 bg-surface-raised text-text-primary rounded-md text-sm font-medium transition-colors group-hover:bg-surface-feature disabled:opacity-50"
            >
              {isUploading ? "Processing..." : "Select Files (.pcap, .pcapng)"}
            </button>
          </div>

          {/* Capture History Table */}
          <div className="bg-surface border border-surface-raised rounded-xl overflow-hidden shadow-sm">
            <div className="px-6 py-4 border-b border-surface-raised flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h3 className="text-xs font-semibold text-text-secondary uppercase tracking-wider">
                Captures Library ({availableCaptures.length})
              </h3>
              <div className="flex gap-2">
                <label className="relative flex-1 sm:w-52">
                  <span className="sr-only">Filter capture library</span>
                  <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-secondary" aria-hidden="true" />
                  <input value={libraryQuery} onChange={event => setLibraryQuery(event.target.value)} placeholder="Filter captures…" className="w-full rounded-md border border-surface-feature bg-background py-1.5 pl-8 pr-3 text-xs outline-none focus:border-interactive" />
                </label>
                <select value={librarySort} onChange={event => setLibrarySort(event.target.value as typeof librarySort)} aria-label="Sort captures" className="rounded-md border border-surface-feature bg-background px-2 py-1.5 text-xs">
                  <option value="newest">Newest</option><option value="risk">Highest risk</option><option value="name">Name</option>
                </select>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full table-fixed text-left text-sm">
                <thead>
                  <tr className="bg-surface border-b border-surface-raised">
                    <th className="w-[42%] px-4 py-3 font-medium text-text-secondary">Capture File</th>
                    <th className="hidden w-[20%] px-4 py-3 font-medium text-text-secondary lg:table-cell">Source</th>
                    <th className="w-[25%] px-4 py-3 font-medium text-text-secondary lg:w-[18%]">Status</th>
                    <th className="w-[18%] px-3 py-3 font-medium text-text-secondary lg:w-[12%]">Score</th>
                    <th className="w-[15%] px-3 py-3 font-medium text-text-secondary text-right lg:w-[8%]">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleCaptures.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-6 py-8 text-center text-text-secondary">
                        {availableCaptures.length ? "No captures match this filter." : "No captures available. Upload a PCAP file or load a sample above."}
                      </td>
                    </tr>
                  ) : (
                    visibleCaptures.map((cap) => (
                      <tr
                        key={cap.id}
                        onClick={() => setActiveCapture(cap)}
                        className={`border-b border-surface-raised/50 cursor-pointer hover:bg-surface-raised transition-colors ${
                          activeCapture?.id === cap.id ? "bg-surface-raised" : ""
                        }`}
                      >
                        <td className="px-4 py-4">
                          <div className="flex min-w-0 items-center gap-3">
                          <Database className="w-4 h-4 text-text-secondary shrink-0" />
                          <div className="min-w-0">
                            <span className="block truncate font-mono font-medium text-text-primary" title={cap.name}>
                              {cap.name}
                            </span>
                            <span className="text-xs text-text-secondary">
                              {new Date(cap.date).toLocaleDateString()}
                            </span>
                          </div>
                          </div>
                        </td>
                        <td className="hidden truncate px-4 py-4 text-text-secondary lg:table-cell" title={cap.source}>{cap.source}</td>
                        <td className="px-4 py-4">
                          <span className={`flex items-center gap-1.5 text-xs font-medium ${cap.status === "Failed" ? "text-critical" : cap.legacy ? "text-warning" : "text-text-secondary"}`}>
                            <CheckCircle className="w-3.5 h-3.5" />
                            {cap.legacy ? "Unverified legacy" : cap.status}
                          </span>
                        </td>
                        <td className="px-3 py-4">
                          <span
                            className={`font-mono font-medium text-sm ${
                              cap.riskLevel === "High"
                                ? "text-critical"
                                : cap.riskLevel === "Medium"
                                ? "text-warning"
                                : "text-text-secondary"
                            }`}
                          >
                            {cap.securityScore === null ? "Unknown" : `${cap.securityScore}/100`}
                          </span>
                        </td>
                        <td className="px-3 py-4 text-right">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              if (window.confirm(`Delete ${cap.name}? This also removes its stored findings and evidence.`)) void deleteCap(cap.id).catch(error => setUploadError(error instanceof Error ? error.message : "Delete failed"));
                            }}
                            title="Delete capture"
                            className="p-1.5 text-text-secondary hover:text-critical rounded hover:bg-surface-feature transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Selected Capture Details pane */}
        <div className="self-start bg-surface border border-surface-raised rounded-xl p-6 flex flex-col">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xs font-semibold text-text-secondary uppercase tracking-wider">
              Active Capture Details
            </h2>
            {activeCapture && (
              <span className="px-2 py-0.5 rounded text-xs font-mono bg-interactive/10 text-interactive border border-interactive/20">
                ACTIVE
              </span>
            )}
          </div>

          {activeCapture ? (
            <div className="space-y-6">
              <div className="space-y-6">
                <div>
                  <div className="text-xs text-text-secondary mb-1">File Name</div>
                  <CaptureNameEditor key={activeCapture.id} id={activeCapture.id} initialName={activeCapture.name} renameCap={renameCap} onError={setUploadError} />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="p-3 bg-surface-raised rounded-lg border border-surface-feature/30">
                    <div className="text-xs text-text-secondary mb-1">Packets</div>
                    <div className="font-mono text-sm font-bold text-text-primary">
                      {activeCapture.packetCount.toLocaleString()}
                    </div>
                  </div>
                  <div className="p-3 bg-surface-raised rounded-lg border border-surface-feature/30">
                    <div className="text-xs text-text-secondary mb-1">Size</div>
                    <div className="font-mono text-sm font-bold text-text-primary">
                      {(activeCapture.sizeBytes / 1048576).toFixed(2)} MB
                    </div>
                  </div>
                  <div className="p-3 bg-surface-raised rounded-lg border border-surface-feature/30">
                    <div className="text-xs text-text-secondary mb-1">VPN Sessions</div>
                    <div className="font-mono text-sm font-bold text-text-primary">
                      {activeCapture.sessions}
                    </div>
                  </div>
                  <div className="p-3 bg-surface-raised rounded-lg border border-surface-feature/30">
                    <div className="text-xs text-text-secondary mb-1">Security SAs</div>
                    <div className="font-mono text-sm font-bold text-text-primary">
                      {activeCapture.securityAssociations}
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-surface-raised">
                  <div className="text-xs text-text-secondary mb-1.5 flex items-center gap-1.5">
                    <FileCheck className="w-3.5 h-3.5 text-text-secondary" />
                    SHA-256 Checksum
                  </div>
                  <div className="font-mono text-xs text-text-secondary break-all bg-background p-2.5 rounded border border-surface-raised select-all">
                    {activeCapture.checksum}
                  </div>
                </div>
              </div>

              <div className="pt-5 border-t border-surface-raised">
                <div className="flex items-center justify-between text-xs text-text-secondary">
                  <span>Engine Status</span>
                  <span className="text-success font-medium flex items-center gap-1">
                    <CheckCircle className="w-3.5 h-3.5" /> Ready for Querying
                  </span>
                </div>
                <div className="mt-5 space-y-2" aria-label="Next steps for active capture">
                  <Link href="/overview" className="btn-primary flex w-full items-center justify-between rounded-md px-4 py-2.5 text-sm font-semibold">
                    Review analysis overview
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <div className="grid grid-cols-2 gap-2">
                    <Link href="/investigate" className="flex items-center justify-center gap-2 rounded-md border border-surface-feature bg-surface-raised px-3 py-2 text-xs font-medium hover:border-interactive hover:text-interactive">
                      <FileCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      Investigate
                    </Link>
                    <Link href="/reports" className="flex items-center justify-center gap-2 rounded-md border border-surface-feature bg-surface-raised px-3 py-2 text-xs font-medium hover:border-interactive hover:text-interactive">
                      <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                      Export report
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-48 text-text-secondary text-sm">
              No capture selected
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function CaptureNameEditor({ id, initialName, renameCap, onError }: { id: string; initialName: string; renameCap: (id: string, name: string) => Promise<void>; onError: (message: string | null) => void }) {
  const [name, setName] = useState(initialName);
  const [busy, setBusy] = useState(false);
  return <div className="flex gap-2">
    <input aria-label="Capture name" value={name} maxLength={120} onChange={event => setName(event.target.value)} className="min-w-0 flex-1 rounded border border-surface-feature bg-background px-2.5 py-2 font-mono text-sm font-semibold outline-none focus:border-interactive" />
    <button type="button" disabled={busy || !name.trim() || name.trim() === initialName} onClick={async()=>{setBusy(true);onError(null);try{await renameCap(id,name);}catch(error){onError(error instanceof Error?error.message:"Rename failed");}finally{setBusy(false);}}} className="rounded border border-surface-feature bg-surface-raised p-2.5 text-text-secondary hover:text-interactive disabled:opacity-40" title="Save capture name"><Save className="h-4 w-4" /></button>
  </div>;
}

"use client";
import { useState } from 'react';
import Link from 'next/link';
import { Download, Eye, FileJson, FileSearch, X } from 'lucide-react';
import { useCapture } from '@/context/CaptureContext';
import { generateReport } from '@/services/api';
export default function ReportsPage() {
  const { activeCapture, teamPerspective } = useCapture();
  const [status,setStatus] = useState('');
  const [busy,setBusy] = useState(false);
  const [sections,setSections] = useState(['summary','findings','limitations','policy']);
  const [notes,setNotes] = useState('');
  const [preview,setPreview] = useState<{ generatedAt:string; perspective:string; analystNotes:string; includedSections:string[]; scope:string; findings:{id:string;severity:string;title:string;description:string;recommendation:string}[]; analysis?:{totalPackets:number;sessions:unknown[];limitations:string[];warnings:string[]}; capture:{name:string;checksum:string;status:string} } | null>(null);
  async function download(format:'json'|'pdf') {
    if (!activeCapture) return;
    setBusy(true); setStatus('Preparing report…');
    try { const blob=await generateReport(activeCapture.id,format,{sections,notes,perspective:teamPerspective}); const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download=`Rakshasetu_${activeCapture.id}.${format}`; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1000); setStatus('Report downloaded.'); }
    catch(e) {setStatus(e instanceof Error?e.message:'Report failed');} finally {setBusy(false);}
  }
  async function previewReport() {
    if (!activeCapture) return;
    setBusy(true); setStatus('Preparing preview…');
    try { const blob=await generateReport(activeCapture.id,'json',{sections,notes,perspective:teamPerspective});setPreview(JSON.parse(await blob.text()));setStatus('Preview ready.'); }
    catch(e){setStatus(e instanceof Error?e.message:'Preview failed');}finally{setBusy(false);}
  }
  return <div className="max-w-3xl space-y-6 pb-10">
    <div><h1 className="text-2xl font-bold">Reports & Deliverables</h1><p className="mt-2 text-text-secondary">Export observed findings, packet references, policy settings, and assessment limitations. Unknown fields remain unknown in both formats.</p></div>
    {!activeCapture ? <div className="rounded-xl border border-surface-feature bg-surface p-6"><p className="text-text-secondary">Select a capture before generating a report.</p><Link href="/captures" className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-interactive">Choose a capture <FileSearch className="h-4 w-4" /></Link></div> :
      <div className="rounded-xl border border-surface-feature bg-surface p-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-text-secondary">Active capture</p>
        <p className="mt-2 break-all font-mono font-semibold">{activeCapture.name}</p>
        <dl className="mt-5 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          <div className="rounded-lg bg-surface-raised p-3"><dt className="text-xs text-text-secondary">Packets</dt><dd className="mt-1 font-mono font-semibold">{activeCapture.packetCount.toLocaleString()}</dd></div>
          <div className="rounded-lg bg-surface-raised p-3"><dt className="text-xs text-text-secondary">Sessions</dt><dd className="mt-1 font-mono font-semibold">{activeCapture.sessions}</dd></div>
          <div className="rounded-lg bg-surface-raised p-3"><dt className="text-xs text-text-secondary">Score</dt><dd className="mt-1 font-mono font-semibold">{activeCapture.securityScore === null ? 'Unknown' : `${activeCapture.securityScore}/100`}</dd></div>
          <div className="rounded-lg bg-surface-raised p-3"><dt className="text-xs text-text-secondary">Status</dt><dd className="mt-1 font-semibold">{activeCapture.status}</dd></div>
        </dl>
        <fieldset className="mt-6"><legend className="text-sm font-semibold">Include sections</legend><div className="mt-3 grid gap-2 sm:grid-cols-2">{[['summary','Executive summary'],['findings','Findings and evidence'],['limitations','Limitations and model'],['policy','Policy snapshot']].map(([value,label])=><label key={value} className="flex items-center gap-2 rounded border border-surface-feature bg-background px-3 py-2 text-sm"><input type="checkbox" checked={sections.includes(value)} onChange={event=>setSections(current=>event.target.checked?[...current,value]:current.filter(section=>section!==value))} />{label}</label>)}</div></fieldset>
        <label className="mt-5 block text-sm font-semibold">Analyst notes<textarea value={notes} onChange={event=>setNotes(event.target.value)} maxLength={2000} rows={4} placeholder="Optional context, scope, or handoff notes…" className="mt-2 w-full resize-y rounded-md border border-surface-feature bg-background p-3 text-sm font-normal outline-none focus:border-interactive" /></label>
        <p className="mt-2 text-xs text-text-secondary">Export perspective: {teamPerspective === 'red' ? 'Red Team' : 'Blue Team'} · {notes.length}/2000 characters</p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <button disabled={busy||sections.length===0} className="flex items-center justify-center gap-2 rounded border border-surface-feature bg-surface-raised px-4 py-2 font-medium hover:border-interactive hover:text-interactive disabled:opacity-50" onClick={previewReport}><Eye className="h-4 w-4" />Preview report</button>
          <button disabled={busy||sections.length===0} className="btn-primary flex items-center justify-center gap-2 rounded px-4 py-2 font-medium disabled:opacity-50" onClick={()=>download('pdf')}><Download className="h-4 w-4" />Download PDF</button>
          <button disabled={busy||sections.length===0} className="flex items-center justify-center gap-2 rounded border border-surface-feature bg-surface-raised px-4 py-2 font-medium hover:border-interactive hover:text-interactive disabled:opacity-50" onClick={()=>download('json')}><FileJson className="h-4 w-4" />Download JSON</button>
        </div>
        <p className="mt-4 min-h-5 text-sm text-text-secondary" role="status" aria-live="polite">{status}</p>
      </div>}
    {preview&&<section className="rounded-xl border border-surface-feature bg-surface p-6" aria-label="Report preview"><div className="flex items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-wider text-interactive">Report preview</p><h2 className="mt-1 text-xl font-bold">{preview.capture.name}</h2><p className="mt-1 text-xs text-text-secondary">Generated {new Date(preview.generatedAt).toLocaleString()} · {preview.perspective==='red'?'Red Team':'Blue Team'}</p></div><button type="button" onClick={()=>setPreview(null)} className="rounded p-2 text-text-secondary hover:bg-surface-raised hover:text-text-primary" aria-label="Close report preview"><X className="h-4 w-4" /></button></div><p className="mt-5 text-sm text-text-secondary">{preview.scope}</p>{preview.analystNotes&&<div className="mt-4 rounded-lg bg-background p-4"><p className="text-xs font-semibold uppercase text-text-secondary">Analyst notes</p><p className="mt-2 whitespace-pre-wrap text-sm">{preview.analystNotes}</p></div>}{preview.includedSections.includes('summary')&&<div className="mt-5 grid grid-cols-2 gap-3 text-sm"><div className="rounded bg-surface-raised p-3"><span className="text-text-secondary">Packets</span><p className="mt-1 font-mono font-semibold">{preview.analysis?.totalPackets??'Unavailable'}</p></div><div className="rounded bg-surface-raised p-3"><span className="text-text-secondary">Flows</span><p className="mt-1 font-mono font-semibold">{preview.analysis?.sessions.length??0}</p></div></div>}{preview.includedSections.includes('findings')&&<div className="mt-5"><h3 className="font-semibold">Findings ({preview.findings.length})</h3><div className="mt-3 space-y-2">{preview.findings.length?preview.findings.map(finding=><article key={finding.id} className="rounded border border-surface-feature p-3"><p className="text-sm font-medium">{finding.severity} · {finding.title}</p><p className="mt-1 text-xs text-text-secondary">{finding.description}</p></article>):<p className="text-sm text-text-secondary">No observed violations. This does not establish that the VPN is secure.</p>}</div></div>}</section>}
  </div>;
}

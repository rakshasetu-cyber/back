"use client";
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { useCapture } from '@/context/CaptureContext';
import type { LiveState } from '@/lib/live';

export default function LabPage() {
  const { createDemo, refreshCaptures, availableCaptures } = useCapture();
  const [message, setMessage] = useState('');
  const [iface, setIface] = useState('');
  const [seconds, setSeconds] = useState(15);
  const [authorized, setAuthorized] = useState(false);
  const [busy, setBusy] = useState(false);
  const [training, setTraining] = useState<Record<string, { scenario: string; label: string; normal: boolean }>>({});
  const [modelVersion, setModelVersion] = useState('lab-v1');
  const [labelSource, setLabelSource] = useState('Known traffic generator and VPN configuration manifest');
  const [trainingMessage, setTrainingMessage] = useState('');
  const refreshedLiveId = useRef('');

  const interfaces = useQuery({
    queryKey: ['interfaces'],
    queryFn: async () => {
      const r = await fetch('/api/live?interfaces');
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      return d.interfaces as { id: string; name: string }[];
    },
    retry: false,
  });

  const live = useQuery({
    queryKey: ['live'],
    queryFn: async () => {
      const r = await fetch('/api/live');
      if (!r.ok) throw new Error('Live status unavailable');
      return (await r.json()).state as LiveState | null;
    },
    refetchInterval: 1000,
  });

  const model = useQuery({ queryKey: ['model-status'], queryFn: async () => { const response = await fetch('/api/model'); if (!response.ok) throw new Error('Model status unavailable'); return response.json() as Promise<{ available: boolean; modelVersion?: string; trainedAt?: string; classes?: string[] }>; } });

  useEffect(()=>{
    if(live.data?.status==='completed'&&live.data.id!==refreshedLiveId.current){
      refreshedLiveId.current=live.data.id;
      void refreshCaptures();
    }
  },[live.data?.id,live.data?.status,refreshCaptures]);

  async function action(stop = false) {
    setBusy(true);
    setMessage('');
    try {
      const r = await fetch('/api/live', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(stop ? { action: 'stop' } : { interface: iface, seconds, authorized }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      await live.refetch();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Capture failed');
    } finally {
      setBusy(false);
    }
  }

  const card = 'bg-surface border border-surface-feature rounded-xl p-6 space-y-4';

  return (
    <div className="max-w-4xl space-y-6">
      <h1 className="text-2xl font-bold">Capture Lab</h1>

      {/* Synthetic parser samples */}
      <section className={card}>
        <h2 className="font-semibold">Synthetic parser samples</h2>
        <p className="text-text-secondary">
          Generate valid IKE proposal fixtures to test parsing and rule evaluation. These are not real VPN sessions or training data.
        </p>
        <div className="flex gap-3">
          {['secure', 'weak'].map((profile) => (
            <button
              key={profile}
              disabled={busy}
              className="btn-primary px-4 py-2 rounded"
              onClick={async () => {
                setBusy(true);
                try {
                  const capture = await createDemo({ name: `${profile}.pcap` });
                  const label = profile === 'secure' ? 'Modern' : 'Legacy';
                  const score = capture.securityScore === null
                    ? 'score unavailable'
                    : `${capture.securityScore}/100 · ${capture.riskLevel}`;
                  setMessage(`${label} sample created and selected: ${score}.`);
                } catch (e) {
                  setMessage(e instanceof Error ? e.message : 'Sample failed');
                } finally {
                  setBusy(false);
                }
              }}
            >
              {profile === 'secure' ? 'Modern proposal' : 'Legacy proposal'}
            </button>
          ))}
        </div>
      </section>

      {/* Live IPsec capture */}
      <section className={card}>
        <h2 className="font-semibold">Live IPsec capture</h2>
        <p className="text-text-secondary">
          Captures only IKE, ESP and AH traffic on the selected local interface. Stops after the time, 100,000 packets, or 50 MB. Results are analysed when the bounded capture ends.
        </p>
        {interfaces.error && <p role="alert">{interfaces.error.message}</p>}
        <label className="block">
          <span className="flex items-center justify-between">Network interface<button type="button" onClick={()=>void interfaces.refetch()} className="text-xs font-medium text-interactive">Refresh interfaces</button></span>
          <select
            aria-label="Network interface"
            className="block bg-surface-raised p-2 w-full mt-2"
            value={iface}
            onChange={(e) => setIface(e.target.value)}
          >
            <option value="">Select interface…</option>
            {interfaces.data?.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          Duration (seconds)
          <input
            className="block bg-surface-raised p-2 mt-2"
            type="number"
            min={1}
            max={60}
            value={seconds}
            onChange={(e) => setSeconds(Number(e.target.value))}
          />
        </label>
        <label className="flex gap-3">
          <input type="checkbox" checked={authorized} onChange={(e) => setAuthorized(e.target.checked)} />
          I am authorized to capture traffic on this interface.
        </label>
        <div className="flex gap-3">
          <button
            className="btn-primary px-4 py-2 rounded"
            disabled={busy || !iface || !authorized || ['capturing', 'analysing'].includes(live.data?.status || '')}
            onClick={() => action()}
          >
            Start capture
          </button>
          <button
            className="border border-surface-feature px-4 py-2 rounded"
            disabled={live.data?.status !== 'capturing'}
            onClick={() => action(true)}
          >
            Stop capture
          </button>
        </div>
        {live.data && (
          <div role="status" className="rounded-lg border border-surface-feature bg-background p-4">
            <div className="flex items-center justify-between gap-3"><p className="font-medium capitalize">{live.data.status === 'analysing' ? 'Analysing captured packets' : live.data.status}</p><span className="font-mono text-xs text-text-secondary">{live.data.interfaceName}</span></div>
            {live.data.status==='capturing'&&<div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-raised"><div className="h-full rounded-full bg-[color:var(--motion-accent)] transition-[width] duration-1000" style={{width:`${live.data.progress??3}%`}} /></div>}
            {live.data.status==='analysing'&&<div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-raised"><div className="h-full w-2/3 animate-pulse rounded-full bg-[color:var(--motion-accent)]" /></div>}
            <p className="mt-3 font-mono text-sm">{live.data.packetCount.toLocaleString()} packets · {formatLiveBytes(live.data.bytes)}</p>
            <p className="mt-1 text-xs text-text-secondary">Application queue drops: {live.data.droppedUserspace}. Kernel drop count: unavailable.</p>
            {live.data.error && <p className="text-warning">{live.data.error}</p>}
            {live.data.status === 'completed' && (
              <Link className="mt-3 inline-flex text-sm font-semibold text-interactive" href="/captures">Open completed capture →</Link>
            )}
          </div>
        )}
      </section>

      <section className={card}>
        <h2 className="font-semibold">Model training</h2>
        <p className="text-text-secondary">Train the local classifier and anomaly baseline only from independent captures whose traffic labels are known from your lab setup. Demo captures are intentionally excluded.</p>
        <div className="rounded-lg border border-surface-feature bg-background p-3 text-sm">
          {model.data?.available ? <p><span className="text-success">Model ready</span> · {model.data.modelVersion} · {model.data.classes?.join(', ')}</p> : <p className="text-text-secondary">No trained model installed.</p>}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm">Model version<input value={modelVersion} maxLength={60} onChange={event=>setModelVersion(event.target.value)} className="mt-1.5 w-full rounded border border-surface-feature bg-background p-2" /></label>
          <label className="text-sm">Label provenance<input value={labelSource} maxLength={300} onChange={event=>setLabelSource(event.target.value)} className="mt-1.5 w-full rounded border border-surface-feature bg-background p-2" /></label>
        </div>
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-text-secondary">Independent labelled captures ({Object.keys(training).length} selected; minimum 6)</p>
          {availableCaptures.filter(capture=>!capture.isDemo && !capture.legacy && capture.status==='Completed').length ? availableCaptures.filter(capture=>!capture.isDemo && !capture.legacy && capture.status==='Completed').map(capture=>{
            const row=training[capture.id];
            return <div key={capture.id} className="rounded-lg border border-surface-feature p-3">
              <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" checked={!!row} onChange={event=>setTraining(current=>{const next={...current};if(event.target.checked)next[capture.id]={scenario:capture.id,label:'',normal:true};else delete next[capture.id];return next;})}/><span className="truncate font-mono">{capture.name}</span></label>
              {row&&<div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                <input aria-label={`Scenario for ${capture.name}`} value={row.scenario} placeholder="Independent scenario" onChange={event=>setTraining(current=>({...current,[capture.id]:{...row,scenario:event.target.value}}))} className="rounded border border-surface-feature bg-background p-2 text-xs" />
                <input aria-label={`Traffic label for ${capture.name}`} value={row.label} placeholder="Traffic class, e.g. web" onChange={event=>setTraining(current=>({...current,[capture.id]:{...row,label:event.target.value}}))} className="rounded border border-surface-feature bg-background p-2 text-xs" />
                <label className="flex items-center gap-2 px-2 text-xs"><input type="checkbox" checked={row.normal} onChange={event=>setTraining(current=>({...current,[capture.id]:{...row,normal:event.target.checked}}))}/>Known normal</label>
              </div>}
            </div>;
          }) : <p className="rounded-lg border border-dashed border-surface-feature p-4 text-sm text-text-secondary">Upload at least six independently generated, labelled PCAPs to enable training.</p>}
        </div>
        <button type="button" className="btn-primary rounded px-4 py-2 text-sm font-semibold" disabled={busy||Object.keys(training).length<6||!modelVersion.trim()||!labelSource.trim()} onClick={async()=>{setBusy(true);setTrainingMessage('Training and validating the model…');try{const response=await fetch('/api/model',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({version:modelVersion,labelSource,captures:Object.entries(training).map(([captureId,row])=>({captureId,...row}))})});const result=await response.json();if(!response.ok)throw new Error(result.error);setTrainingMessage(`Model ${result.modelVersion} trained. Reanalyse captures to apply it.`);await model.refetch();}catch(error){setTrainingMessage(error instanceof Error?error.message:'Training failed');}finally{setBusy(false);}}}>Train and validate model</button>
        <p role="status" className="whitespace-pre-wrap text-sm text-text-secondary">{trainingMessage}</p>
      </section>

      <p role="status">{message}</p>
    </div>
  );
}

function formatLiveBytes(value:number){if(value<1024)return `${value} B`;if(value<1024*1024)return `${(value/1024).toFixed(1)} KB`;return `${(value/1024/1024).toFixed(2)} MB`;}

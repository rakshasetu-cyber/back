import { NextRequest, NextResponse } from 'next/server';
import { getCaptureDetail } from '@/lib/captures';
import { createElement as h } from 'react';
import { Document, Page, Text, View, renderToBuffer } from '@react-pdf/renderer';
export const runtime = 'nodejs';
export async function POST(request: NextRequest) {
  const body = await request.json().catch(()=>null);
  if (!body || typeof body.captureId !== 'string' || !['json','pdf'].includes(body.format || 'json')) return NextResponse.json({error:'captureId and supported format required'},{status:400});
  const detail = getCaptureDetail(body.captureId);
  if (!detail) return NextResponse.json({error:'Capture not found'},{status:404});
  const allowedSections=['summary','findings','limitations','policy'];
  const sections=Array.isArray(body.sections)?body.sections.filter((section:unknown):section is string=>typeof section==='string'&&allowedSections.includes(section)):allowedSections;
  const notes=typeof body.notes==='string'?body.notes.trim().slice(0,2000):'';
  const perspective=body.perspective==='red'?'red':'blue';
  const report = { generatedAt: new Date().toISOString(), perspective, analystNotes:notes, includedSections:sections, scope: 'Observed IKE negotiation and IPsec flow metadata; full-tunnel security is unknown.', ...detail };
  const format=body.format || 'json';
  const headers={'Content-Type':format==='pdf'?'application/pdf':'application/json','Content-Disposition':`attachment; filename="Rakshasetu_${detail.capture.id.replace(/[^a-zA-Z0-9-]/g,'')}.${format}"`};
  if (format==='json') return new NextResponse(JSON.stringify(report,null,2),{headers});
  const text = (value:string, bold=false) => h(Text,{style:{fontSize:10,marginBottom:8,lineHeight:1.5,fontFamily:bold?'Helvetica-Bold':'Helvetica'}},value);
  const blocks = [
    text('RAKSHASETU | Evidence-based assessment',true), text(`Capture: ${detail.capture.name}`),
    text(`Generated: ${report.generatedAt} | Status: ${detail.capture.status} | Perspective: ${perspective==='red'?'Red Team':'Blue Team'}`), text(`Checksum: ${detail.capture.checksum}`),
    text(report.scope), text(`Full-tunnel security score: Unknown. Source: ${detail.capture.isDemo?'Synthetic demo':detail.capture.source}`),
    ...(notes?[text('Analyst notes',true),text(notes)]:[]),
    ...(sections.includes('summary')&&detail.capture.analysisError?[text(detail.capture.analysisError)]:[]),
    ...(sections.includes('summary')?[text(`Packets examined: ${detail.analysis?.totalPackets ?? 'Unavailable'} | Flows: ${detail.analysis?.sessions.length ?? 0}`)]:[]),
    ...(detail.analysis?.truncated?[text('PARTIAL ANALYSIS: configured capture limits were reached.')]:[]),
    ...(sections.includes('findings')?[text('Observed findings',true),...(!detail.findings.length?[text('No observed violations. This does not establish that the VPN is secure.')]:[]),...detail.findings.map(f=>h(View,{key:f.id,wrap:false,style:{marginBottom:12,padding:10,backgroundColor:'#f1f5f9'}},text(`${f.severity}: ${f.title}`,true),text(f.description),text(`Evidence: ${detail.evidence.find(e=>e.id===f.evidenceId)?.packetReferences?.join(', ') || 'Unavailable'}`),text(f.recommendation)))]:[]),
    ...(sections.includes('limitations')?[text('Scope and limitations',true),...(detail.analysis?.limitations || []).map(l=>text(l)),...(detail.analysis?.warnings || []).map(l=>text(l)),text('Machine learning',true),text(detail.analysis?.ml.available?`Model ${detail.analysis.ml.modelVersion}; see JSON export for individual predictions. Outputs do not establish malicious intent.`:detail.analysis?.ml.reason || 'Unavailable')]:[]),
    ...(sections.includes('policy')?[text('Policy snapshot',true),text(JSON.stringify(detail.analysis?.policy || {}))]:[]),
  ];
  const document=h(Document,{title:'Rakshasetu Assessment',author:'Rakshasetu'},h(Page,{size:'A4',style:{padding:40}},...blocks,h(Text,{fixed:true,style:{position:'absolute',bottom:20,left:40,fontSize:8},render:({pageNumber,totalPages})=>`${pageNumber} / ${totalPages}`})));
  const buffer=await renderToBuffer(document);
  return new NextResponse(new Uint8Array(buffer),{headers});
}

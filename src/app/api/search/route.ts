import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import type { CaptureRow, AnalysisResult } from '@/lib/contracts';
import type { SearchResult } from '@/services/api';
export async function GET(request: NextRequest) {
  const q=(request.nextUrl.searchParams.get('q')||'').trim().toLowerCase();
  if(q.length<2)return NextResponse.json({results:[]});
  if(q.length>200)return NextResponse.json({error:'Search query is too long'},{status:400});
  const results:(SearchResult & {captureId:string})[]=[];
  const rows=getDb().prepare('SELECT * FROM captures ORDER BY date DESC LIMIT 500').all() as CaptureRow[];
  for(const row of rows) {
    if([row.name,row.checksum,row.source].some(s=>s.toLowerCase().includes(q)))results.push({type:'capture',id:row.id,captureId:row.id,title:row.name,subtitle:row.engineVersion===3?row.status:'Legacy: reanalysis required',href:'/overview'});
    const analysis:AnalysisResult|null=row.engineVersion===3&&row.telemetry?JSON.parse(row.telemetry):null;
    for(const flow of analysis?.sessions||[]) {
      if([flow.sourceIp,flow.destinationIp,...flow.spis,...flow.ikeSpis].some(s=>s.toLowerCase().includes(q)))results.push({type:'session',id:flow.sessionId,captureId:row.id,title:`${flow.sourceIp} → ${flow.destinationIp}`,subtitle:`${flow.protocol} · ${row.name}`,href:`/investigate#session-${encodeURIComponent(flow.sessionId)}`});
      for(const violation of flow.assessment.violations)if(violation.title.toLowerCase().includes(q)) {
        const stored=getDb().prepare('SELECT id FROM findings WHERE captureId=? AND sessionId=? AND title=? LIMIT 1').get(row.id,flow.sessionId,violation.title) as {id:string}|undefined;
        if(stored) results.push({type:'finding',id:stored.id,captureId:row.id,title:violation.title,subtitle:row.name,href:`/posture#finding-${encodeURIComponent(stored.id)}`});
      }
    }
    if(results.length>=30)break;
  }
  return NextResponse.json({results:results.slice(0,30)});
}

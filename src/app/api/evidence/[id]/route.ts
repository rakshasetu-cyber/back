import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
export async function GET(_request: NextRequest,{params}:{params:Promise<{id:string}>}) {
  const {id}=await params;
  const evidence=getDb().prepare('SELECT e.* FROM evidence e JOIN findings f ON f.evidenceId=e.id JOIN captures c ON f.captureId=c.id WHERE e.id=? AND c.engineVersion=3').get(id) as {packetReferences:string}|undefined;
  if(!evidence)return NextResponse.json({error:'Evidence not found or legacy analysis is unverified'},{status:404});
  return NextResponse.json({evidence:{...evidence,packetReferences:JSON.parse(evidence.packetReferences)}});
}

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import type { Finding } from '@/types';
export async function GET(_request: NextRequest,{params}:{params:Promise<{id:string}>}) {
  const db=getDb();const {id}=await params;
  const finding=db.prepare('SELECT f.* FROM findings f JOIN captures c ON f.captureId=c.id WHERE f.id=? AND c.engineVersion=3').get(id) as Finding|undefined;
  if(!finding)return NextResponse.json({error:'Finding not found or legacy analysis is unverified'},{status:404});
  const evidence=db.prepare('SELECT * FROM evidence WHERE id=?').get(finding.evidenceId) as {packetReferences:string}|undefined;
  return NextResponse.json({finding,evidence:evidence?{...evidence,packetReferences:JSON.parse(evidence.packetReferences)}:null});
}

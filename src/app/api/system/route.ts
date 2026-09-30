import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';
import { getDb } from '@/lib/db';
import { recordAudit } from '@/lib/audit';

export const runtime='nodejs';
const root=()=>path.resolve(/* turbopackIgnore: true */ process.env.RAKSHASETU_DATA_DIR || path.join(process.cwd(),'data'));

export async function GET() {
  const db=getDb();
  const counts=db.prepare('SELECT COUNT(*) captures, COALESCE(SUM(sizeBytes),0) captureBytes FROM captures').get() as {captures:number;captureBytes:number};
  const events=db.prepare('SELECT createdAt,action,targetType,targetId,detail FROM audit_events ORDER BY id DESC LIMIT 20').all();
  const backupDir=path.join(root(),'backups');
  const backups=await fs.readdir(backupDir).catch(()=>[]);
  return NextResponse.json({...counts,backupCount:backups.filter(name=>name.endsWith('.db')).length,events});
}

export async function POST(request:NextRequest) {
  const body=await request.json().catch(()=>null);
  if(body?.action!=='backup') return NextResponse.json({error:'Unsupported system action'},{status:400});
  const backupDir=path.join(root(),'backups');
  await fs.mkdir(backupDir,{recursive:true});
  const name=`rakshasetu-${new Date().toISOString().replace(/[:.]/g,'-')}.db`;
  const destination=path.join(backupDir,name);
  await getDb().backup(destination);
  recordAudit('backup.created','database',name,'Local SQLite backup');
  return NextResponse.json({success:true,name});
}

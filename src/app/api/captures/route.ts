import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { analyzeCapture, python } from '@/lib/analysis';
import { publicCapture } from '@/lib/captures';
import { getSettings } from '@/lib/settings';
import type { CaptureRow } from '@/lib/contracts';
import { randomUUID, createHash } from 'crypto';
import { execFile } from 'child_process';
import { promisify } from 'util';
import fs from 'fs/promises';
import path from 'path';
import { recordAudit } from '@/lib/audit';
export const runtime = 'nodejs';
export async function GET() {
  const rows = getDb().prepare('SELECT * FROM captures ORDER BY date DESC').all() as CaptureRow[];
  return NextResponse.json({ captures: rows.map(publicCapture) });
}
export async function POST(request: NextRequest) {
  const db = getDb();
  const id = `cap-${randomUUID()}`;
  const directory = path.join(process.env.RAKSHASETU_DATA_DIR || process.cwd(), 'uploads');
  await fs.mkdir(directory, { recursive: true });
  let name: string, source: string, buffer: Buffer, filePath: string, demo = false;
  try {
    const maxSize = getSettings().maxUploadMb*1024*1024;
    if (Number(request.headers.get('content-length')) > maxSize+65536) return NextResponse.json({ error: 'Upload exceeds configured size limit' }, { status: 413 });
    if (request.headers.get('content-type')?.includes('multipart/form-data')) {
      const file = (await request.formData()).get('file');
      if (!(file instanceof File)) return NextResponse.json({ error: 'Capture file is required' }, { status: 400 });
      if (!/\.(pcap|pcapng|cap|dmp)$/i.test(file.name)) return NextResponse.json({ error: 'Unsupported capture extension' }, { status: 400 });
      if (file.size > maxSize) return NextResponse.json({ error: 'Upload exceeds configured size limit' }, { status: 413 });
      name = path.basename(file.name).slice(0,200); source = 'File Upload';
      buffer = Buffer.from(await file.arrayBuffer());
      const magic = buffer.subarray(0,4).toString('hex');
      if (!['d4c3b2a1','a1b2c3d4','4d3cb2a1','a1b23c4d','0a0d0d0a'].includes(magic)) return NextResponse.json({ error: 'File is not a valid PCAP/PCAPNG capture' }, { status: 400 });
      filePath = path.join(directory, `${id}.pcap`);
      await fs.writeFile(filePath, buffer);
    } else {
      const body = await request.json() as { name?: string; profile?: string };
      const profile = body.profile === 'weak' || body.name?.toLowerCase().includes('weak') ? 'weak' : 'secure';
      name = `Synthetic_${profile}_sample.pcap`; source = 'Synthetic demo'; demo = true;
      filePath = path.join(directory, `${id}.pcap`);
      await promisify(execFile)(python, [path.join(process.cwd(),'scripts','generate_sample_pcap.py'), filePath, profile, '120'], { timeout: 30000 });
      buffer = await fs.readFile(/* turbopackIgnore: true */ filePath);
    }
    db.prepare('INSERT INTO captures (id,name,date,sizeBytes,packetCount,source,status,checksum,filePath,isDemo,engineVersion) VALUES (?,?,?,?,?,?,?,?,?,?,?)')
      .run(id,name,new Date().toISOString(),buffer.length,0,source,'Processing',`sha256:${createHash('sha256').update(buffer).digest('hex')}`,filePath,demo ? 1 : 0,3);
    try { await analyzeCapture(id); } catch { /* Failed state and reason are persisted. */ }
    const capture = db.prepare('SELECT * FROM captures WHERE id=?').get(id) as CaptureRow;
    recordAudit('capture.created','capture',id,`${name} · ${source}`);
    return NextResponse.json({ capture: publicCapture(capture), ...(capture.status === 'Failed' ? { error: capture.analysisError } : {}) }, { status: capture.status === 'Failed' ? 422 : 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Capture creation failed' }, { status: 400 });
  }
}

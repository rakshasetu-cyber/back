import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getCaptureDetail } from '@/lib/captures';
import { analyzeCapture, clearAnalysis } from '@/lib/analysis';
import type { CaptureRow } from '@/lib/contracts';
import fs from 'fs';
import path from 'path';
import { recordAudit } from '@/lib/audit';
type Context = { params: Promise<{ id: string }> };
export async function GET(_request: NextRequest, { params }: Context) {
  const result = getCaptureDetail((await params).id);
  return NextResponse.json(result || { error: 'Capture not found' }, { status: result ? 200 : 404 });
}
export async function POST(_request: NextRequest, { params }: Context) {
  const { id } = await params;
  if (!getCaptureDetail(id)) return NextResponse.json({ error: 'Capture not found' }, { status: 404 });
  try { await analyzeCapture(id); return NextResponse.json(getCaptureDetail(id)); }
  catch { return NextResponse.json({ ...getCaptureDetail(id), error: 'Reanalysis failed; see capture error.' }, { status: 422 }); }
}
export async function PATCH(request: NextRequest, { params }: Context) {
  const { id } = await params;
  const body = await request.json().catch(() => null) as { name?: unknown } | null;
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  if (!name || name.length > 120) return NextResponse.json({ error: 'Name must be between 1 and 120 characters' }, { status: 400 });
  if (/[/\\\u0000-\u001f]/.test(name)) return NextResponse.json({ error: 'Name contains unsupported characters' }, { status: 400 });
  const db = getDb();
  const result = db.prepare('UPDATE captures SET name=? WHERE id=?').run(name, id);
  if (!result.changes) return NextResponse.json({ error: 'Capture not found' }, { status: 404 });
  recordAudit('capture.renamed','capture',id,name);
  return NextResponse.json({ capture: getCaptureDetail(id)?.capture });
}
export async function DELETE(_request: NextRequest, { params }: Context) {
  const { id } = await params;
  const db = getDb();
  const capture = db.prepare('SELECT * FROM captures WHERE id=?').get(id) as CaptureRow | undefined;
  if (!capture) return NextResponse.json({ error: 'Capture not found' }, { status: 404 });
  if (capture.status === 'Processing') return NextResponse.json({ error: 'Capture is still processing' }, { status: 409 });
  if (capture.filePath) {
    const root = path.resolve(process.env.RAKSHASETU_DATA_DIR || process.cwd(), 'uploads');
    const relative = path.relative(root,path.resolve(capture.filePath));
    if (relative && !relative.startsWith('..') && !path.isAbsolute(relative) && fs.existsSync(capture.filePath)) fs.unlinkSync(capture.filePath);
  }
  db.transaction(() => { clearAnalysis(id); db.prepare('DELETE FROM captures WHERE id=?').run(id); })();
  recordAudit('capture.deleted','capture',id,capture.name);
  return NextResponse.json({ success: true });
}

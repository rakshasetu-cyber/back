import { NextRequest, NextResponse } from 'next/server';
import { getSettings, settingsSchema } from '@/lib/settings';
import { getDb } from '@/lib/db';
import { recordAudit } from '@/lib/audit';
export async function GET() { return NextResponse.json(getSettings()); }
export async function PUT(request: NextRequest) {
  const parsed = settingsSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid engine settings' }, { status: 400 });
  getDb().prepare('INSERT INTO settings(id,value) VALUES(1,?) ON CONFLICT(id) DO UPDATE SET value=excluded.value').run(JSON.stringify(parsed.data));
  recordAudit('settings.updated','engine','settings','Analysis limits and policy changed');
  return NextResponse.json(parsed.data);
}

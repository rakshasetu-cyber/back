import { NextRequest, NextResponse } from 'next/server';
import { getCaptureDetail } from '@/lib/captures';
export async function GET(request: NextRequest) {
  const id = request.nextUrl.searchParams.get('captureId');
  if (!id) return NextResponse.json({ error: 'captureId is required' }, { status: 400 });
  const detail = getCaptureDetail(id);
  if (!detail) return NextResponse.json({ error: 'Capture not found' }, { status: 404 });
  return NextResponse.json(detail.analysis ? { available: true, captureId: id, ...detail.analysis } : { available: false, message: detail.capture.analysisError || 'No analysis available' });
}

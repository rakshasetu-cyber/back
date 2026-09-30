import { NextRequest, NextResponse } from 'next/server';
import { listInterfaces, liveState, startLive, stopLive } from '@/lib/live';
export const runtime='nodejs';
export async function GET(request: NextRequest) {
  try { return NextResponse.json(request.nextUrl.searchParams.has('interfaces')?{interfaces:await listInterfaces()}:{state:liveState()}); }
  catch(e) {return NextResponse.json({error:e instanceof Error?e.message:'Live capture unavailable'},{status:503});}
}
export async function POST(request: NextRequest) {
  const body=await request.json().catch(()=>null);
  if(body?.action==='stop') return NextResponse.json({state:stopLive()});
  if(body?.authorized!==true || typeof body?.interface!=='string' || !Number.isInteger(body?.seconds) || body.seconds<1 || body.seconds>60) return NextResponse.json({error:'Select an interface, confirm authorization, and choose 1–60 seconds.'},{status:400});
  try {return NextResponse.json({state:await startLive(body.interface,body.seconds)},{status:201});}
  catch(e) {return NextResponse.json({error:e instanceof Error?e.message:'Could not start capture'},{status:409});}
}

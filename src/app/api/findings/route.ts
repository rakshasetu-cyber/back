import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
export async function GET(request: NextRequest) {
  const params=request.nextUrl.searchParams;const bindings:string[]=[];
  let query='SELECT f.* FROM findings f JOIN captures c ON f.captureId=c.id WHERE c.engineVersion=3';
  for(const [key,column] of [['captureId','captureId'],['severity','severity'],['category','category']]) { const value=params.get(key);if(value){query+=` AND f.${column}=?`;bindings.push(value);} }
  return NextResponse.json({findings:getDb().prepare(query+' ORDER BY f.severity').all(...bindings)});
}

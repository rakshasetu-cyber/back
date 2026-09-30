import { NextRequest, NextResponse } from 'next/server';
// This application controls local packet capture and is intentionally a single-user localhost tool.
export function proxy(request: NextRequest) {
  const host=request.headers.get('host') || '';
  if(!/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host)) return NextResponse.json({error:'Localhost access only'},{status:403});
  const origin=request.headers.get('origin');
  if(origin && origin!==`http://${host}` && origin!==`https://${host}`) return NextResponse.json({error:'Cross-origin API requests are not allowed'},{status:403});
  return NextResponse.next();
}
export const config={matcher:'/api/:path*'};

import { spawn, execFile, type ChildProcess } from 'child_process';
import { promisify } from 'util';
import { randomUUID, createHash } from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { python, analyzeCapture } from './analysis';
import { getDb } from './db';
export interface LiveState { id: string; status: 'capturing'|'analysing'|'completed'|'failed'; packetCount: number; bytes: number; droppedUserspace: number; kernelDrops: number|null; startedAt: string; endsAt: string; interfaceName: string; progress?: number; error?: string; captureId?: string }
const globalLive=globalThis as typeof globalThis & { rakshaLive?: { state: LiveState; process: ChildProcess } };
const script=()=>path.join(process.cwd(),'scripts','live_sniffer.py');
export async function listInterfaces(): Promise<{id:string;name:string}[]> {
  try {
    const {stdout}=await promisify(execFile)(python,[script(),'--list'],{timeout:15000});
    return JSON.parse(stdout);
  } catch(error) {
    const output=(error as Error & {stdout?:string}).stdout;
    let message='Interface discovery failed. Check the capture driver and permissions.';
    if(output) { try { message=JSON.parse(output).error || message; } catch {} }
    throw new Error(message);
  }
}
export function liveState() {
  const state=globalLive.rakshaLive?.state;
  if(!state) return null;
  const duration=new Date(state.endsAt).getTime()-new Date(state.startedAt).getTime();
  const progress=state.status==='capturing'&&duration>0?Math.min(100,Math.max(3,((Date.now()-new Date(state.startedAt).getTime())/duration)*100)):state.status==='completed'?100:undefined;
  return {...state,progress};
}
export function stopLive() { globalLive.rakshaLive?.process.stdin?.write('stop\n'); return liveState(); }
export async function startLive(iface: string, seconds: number) {
  if (['capturing','analysing'].includes(liveState()?.status || '')) throw new Error('A live capture is already running');
  if (!(await listInterfaces()).some(i=>i.id===iface)) throw new Error('Unknown interface');
  const id=`cap-${randomUUID()}`;
  const directory=path.join(process.env.RAKSHASETU_DATA_DIR || process.cwd(),'uploads');
  await fs.mkdir(directory,{recursive:true});
  const file=path.join(directory,`${id}.pcap`);
  if (['capturing','analysing'].includes(liveState()?.status || '')) throw new Error('A live capture is already running');
  const child=spawn(python,[script(),'--interface',iface,'--output',file,'--seconds',String(seconds),'--packets','100000','--bytes','50000000'],{windowsHide:true,stdio:['pipe','pipe','pipe']});
  const startedAt=new Date();
  const state: LiveState={id,status:'capturing',packetCount:0,bytes:0,droppedUserspace:0,kernelDrops:null,startedAt:startedAt.toISOString(),endsAt:new Date(startedAt.getTime()+seconds*1000).toISOString(),interfaceName:iface};
  globalLive.rakshaLive={state,process:child};
  let pending='',stderr='';
  const watchdog=setTimeout(()=>{state.status='failed';state.error='Live capture exceeded its time limit';child.kill();},(seconds+20)*1000);
  child.stderr?.on('data',(data:Buffer)=>{stderr=(stderr+data.toString()).slice(-2000);});
  child.stdout?.on('data',(data:Buffer)=>{
    pending+=data.toString(); const lines=pending.split('\n');pending=lines.pop() || '';
    for(const line of lines) try {
      const update=JSON.parse(line) as Partial<LiveState>;
      if(typeof update.packetCount==='number') state.packetCount=update.packetCount;
      if(typeof update.bytes==='number') state.bytes=update.bytes;
      if(typeof update.droppedUserspace==='number') state.droppedUserspace=update.droppedUserspace;
      if(update.status==='failed') {state.status='failed';state.error=update.error;}
    } catch { /* Ignore non-JSON library diagnostics. */ }
  });
  child.on('error',e=>{clearTimeout(watchdog);state.status='failed';state.error=e.message;});
  child.on('close',async(code)=>{
    clearTimeout(watchdog);
    if(code!==0 || state.status==='failed') {state.status='failed';state.error ||= stderr || 'Capture process failed';return;}
    if(!state.packetCount) {state.status='failed';state.error='No matching IPsec packets were captured.';return;}
    state.status='analysing';
    try {
      const buffer=await fs.readFile(file);
      getDb().prepare('INSERT INTO captures(id,name,date,sizeBytes,packetCount,source,status,checksum,filePath,engineVersion) VALUES(?,?,?,?,?,?,?,?,?,3)')
        .run(id,`Live_${new Date().toISOString().replace(/[:.]/g,'-')}.pcap`,new Date().toISOString(),buffer.length,state.packetCount,`Live interface: ${iface}`,'Processing',`sha256:${createHash('sha256').update(buffer).digest('hex')}`,file);
      await analyzeCapture(id);state.captureId=id;state.status='completed';
    } catch(e) {state.status='failed';state.error=e instanceof Error?e.message:'Live analysis failed';}
  });
  return state;
}

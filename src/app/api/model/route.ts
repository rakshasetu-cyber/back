import { NextRequest, NextResponse } from 'next/server';
import { execFile } from 'child_process';
import { promisify } from 'util';
import fs from 'fs/promises';
import path from 'path';
import { getDb } from '@/lib/db';
import { python } from '@/lib/analysis';
import type { CaptureRow } from '@/lib/contracts';
import { recordAudit } from '@/lib/audit';

export const runtime = 'nodejs';
const execute = promisify(execFile);
const modelPath = () => process.env.RAKSHASETU_MODEL_PATH || path.join(process.cwd(), 'ml', 'model.json');

export async function GET() {
  try {
    const model = JSON.parse(await fs.readFile(/* turbopackIgnore: true */ modelPath(), 'utf8')) as { modelVersion?: string; trainedAt?: string; classes?: string[]; metrics?: unknown };
    return NextResponse.json({ available: true, modelVersion: model.modelVersion, trainedAt: model.trainedAt, classes: model.classes, metrics: model.metrics });
  } catch {
    return NextResponse.json({ available: false });
  }
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null) as { version?: unknown; labelSource?: unknown; captures?: unknown } | null;
  const version = typeof body?.version === 'string' ? body.version.trim() : '';
  const labelSource = typeof body?.labelSource === 'string' ? body.labelSource.trim() : '';
  const entries = Array.isArray(body?.captures) ? body.captures : [];
  if (!version || version.length > 60 || !labelSource || labelSource.length > 300) return NextResponse.json({ error: 'Model version and label provenance are required.' }, { status: 400 });
  if (entries.length < 6 || entries.length > 100) return NextResponse.json({ error: 'Select 6–100 independent labelled captures.' }, { status: 400 });

  const db = getDb();
  const manifestEntries: { path: string; scenario: string; label: string; normal: boolean; labelSource: string }[] = [];
  const scenarios = new Set<string>();
  const labels = new Set<string>();
  for (const raw of entries) {
    const item = raw as { captureId?: unknown; scenario?: unknown; label?: unknown; normal?: unknown };
    const captureId = typeof item.captureId === 'string' ? item.captureId : '';
    const scenario = typeof item.scenario === 'string' ? item.scenario.trim() : '';
    const label = typeof item.label === 'string' ? item.label.trim() : '';
    if (!captureId || !scenario || scenario.length > 100 || !label || label.length > 80 || typeof item.normal !== 'boolean') return NextResponse.json({ error: 'Every capture needs a scenario, traffic label, and normal/anomalous designation.' }, { status: 400 });
    if (scenarios.has(scenario)) return NextResponse.json({ error: 'Each selected capture must use an independent scenario name.' }, { status: 400 });
    const capture = db.prepare('SELECT * FROM captures WHERE id=?').get(captureId) as CaptureRow | undefined;
    if (!capture || capture.isDemo || capture.status !== 'Completed' || !capture.filePath) return NextResponse.json({ error: 'Training accepts only completed, non-demo captures with their original files.' }, { status: 400 });
    scenarios.add(scenario); labels.add(label);
    manifestEntries.push({ path: path.resolve(capture.filePath), scenario, label, normal: item.normal, labelSource });
  }
  if (labels.size < 2) return NextResponse.json({ error: 'At least two traffic classes are required.' }, { status: 400 });

  const dataRoot = process.env.RAKSHASETU_DATA_DIR || path.join(process.cwd(), 'data');
  const trainingDir = path.join(dataRoot, 'model-training');
  await fs.mkdir(trainingDir, { recursive: true });
  const manifest = path.join(trainingDir, 'manifest.json');
  const dataset = path.join(trainingDir, 'features.csv');
  await fs.writeFile(manifest, JSON.stringify({ captures: manifestEntries }, null, 2));
  try {
    await execute(python, [path.join(process.cwd(), 'ml', 'export_dataset.py'), manifest, dataset], { timeout: 240000, maxBuffer: 8 * 1024 * 1024 });
    const result = await execute(python, [path.join(process.cwd(), 'ml', 'train.py'), dataset, modelPath(), '--version', version], { timeout: 300000, maxBuffer: 16 * 1024 * 1024 });
    const metrics = JSON.parse(result.stdout) as unknown;
    recordAudit('model.trained','model',version,`${entries.length} labelled captures`);
    return NextResponse.json({ available: true, modelVersion: version, metrics });
  } catch (error) {
    const detail = error as Error & { stderr?: string };
    return NextResponse.json({ error: (detail.stderr || detail.message || 'Training failed').slice(0, 2000) }, { status: 422 });
  }
}

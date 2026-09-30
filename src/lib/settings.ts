import { z } from 'zod';
import { getDb } from './db';
import type { EngineSettings } from './contracts';
export const settingsSchema = z.object({
  minAesKeyLength: z.union([z.literal(128), z.literal(256)]),
  flagLegacyDh: z.boolean(), maxPackets: z.number().int().min(100).max(1000000),
  maxUploadMb: z.number().int().min(1).max(200),
}).strict();
export function getSettings(): EngineSettings {
  const row = getDb().prepare('SELECT value FROM settings WHERE id=1').get() as { value: string } | undefined;
  return row ? settingsSchema.parse(JSON.parse(row.value)) : { minAesKeyLength: 128, flagLegacyDh: true, maxPackets: 1000000, maxUploadMb: 50 };
}

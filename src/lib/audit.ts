import { getDb } from './db';

export function recordAudit(action: string, targetType: string, targetId?: string | null, detail = '') {
  getDb().prepare('INSERT INTO audit_events(createdAt,action,targetType,targetId,detail) VALUES(?,?,?,?,?)')
    .run(new Date().toISOString(), action.slice(0, 80), targetType.slice(0, 80), targetId || null, detail.slice(0, 500));
}

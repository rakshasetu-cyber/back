import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
let instance: Database.Database | null = null;
export function getDb(): Database.Database {
  if (instance) return instance;
  const dataDir = process.env.RAKSHASETU_DATA_DIR || path.join(process.cwd(), 'data');
  fs.mkdirSync(dataDir, { recursive: true });
  const db = new Database(path.join(dataDir, 'rakshasetu.db'));
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(`
    CREATE TABLE IF NOT EXISTS captures (id TEXT PRIMARY KEY, name TEXT NOT NULL, date TEXT NOT NULL,
      sizeBytes REAL NOT NULL, packetCount INTEGER NOT NULL, source TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Processing', securityScore INTEGER NOT NULL DEFAULT 0,
      riskLevel TEXT NOT NULL DEFAULT 'Unknown', sessions INTEGER NOT NULL DEFAULT 0,
      securityAssociations INTEGER NOT NULL DEFAULT 0, checksum TEXT NOT NULL DEFAULT '', filePath TEXT);
    CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, captureId TEXT NOT NULL, sourceIp TEXT NOT NULL,
      destinationIp TEXT NOT NULL, ikeVersion TEXT NOT NULL DEFAULT 'Unknown',
      FOREIGN KEY(captureId) REFERENCES captures(id) ON DELETE CASCADE);
    CREATE TABLE IF NOT EXISTS security_associations (id TEXT PRIMARY KEY, sessionId TEXT NOT NULL, spi TEXT NOT NULL,
      direction TEXT NOT NULL, protocol TEXT NOT NULL, mode TEXT NOT NULL, encryptionAlgorithm TEXT NOT NULL,
      encryptionKeyLength INTEGER NOT NULL, encryptionMode TEXT NOT NULL, integrityAlgorithm TEXT NOT NULL,
      pfsEnabled INTEGER NOT NULL, dhGroup TEXT NOT NULL, lifetimeSeconds INTEGER NOT NULL,
      FOREIGN KEY(sessionId) REFERENCES sessions(id) ON DELETE CASCADE);
    CREATE TABLE IF NOT EXISTS findings (id TEXT PRIMARY KEY, captureId TEXT NOT NULL, sessionId TEXT,
      severity TEXT NOT NULL, category TEXT NOT NULL, title TEXT NOT NULL, description TEXT NOT NULL,
      recommendation TEXT NOT NULL, evidenceId TEXT NOT NULL, isPolicyViolation INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY(captureId) REFERENCES captures(id) ON DELETE CASCADE);
    CREATE TABLE IF NOT EXISTS evidence (id TEXT PRIMARY KEY, type TEXT NOT NULL, description TEXT NOT NULL,
      confidence INTEGER NOT NULL DEFAULT 0, packetReferences TEXT, rawObservation TEXT);
    CREATE TABLE IF NOT EXISTS ai_classifications (id TEXT PRIMARY KEY, targetId TEXT NOT NULL,
      predictedClass TEXT NOT NULL, confidence INTEGER NOT NULL DEFAULT 0, explanation TEXT NOT NULL,
      modelType TEXT NOT NULL, modelVersion TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS settings (id INTEGER PRIMARY KEY CHECK(id=1), value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS audit_events (id INTEGER PRIMARY KEY AUTOINCREMENT, createdAt TEXT NOT NULL,
      action TEXT NOT NULL, targetType TEXT NOT NULL, targetId TEXT, detail TEXT NOT NULL DEFAULT '');
  `);
  const columns = new Set((db.prepare('PRAGMA table_info(captures)').all() as { name: string }[]).map(c => c.name));
  const migrations = { engineVersion: 'INTEGER NOT NULL DEFAULT 0', isDemo: 'INTEGER NOT NULL DEFAULT 0', analysisError: 'TEXT', telemetry: 'TEXT' };
  for (const [name, definition] of Object.entries(migrations)) {
    if (!columns.has(name)) db.exec(`ALTER TABLE captures ADD COLUMN ${name} ${definition}`);
  }
  instance = db;
  return db;
}

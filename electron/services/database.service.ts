import Database from 'better-sqlite3'
import path from 'path'
import { app } from 'electron'
import fs from 'fs'

export class DatabaseService {
  private static instance: DatabaseService
  private db: Database.Database | null = null

  static getInstance(): DatabaseService {
    if (!DatabaseService.instance) {
      DatabaseService.instance = new DatabaseService()
    }
    return DatabaseService.instance
  }

  private getDbPath(): string {
    const userDataPath = app.getPath('userData')
    return path.join(userDataPath, 'orgvault.db')
  }

  async initialize(): Promise<void> {
    const dbPath = this.getDbPath()
    const dbDir = path.dirname(dbPath)

    if (!fs.existsSync(dbDir)) {
      fs.mkdirSync(dbDir, { recursive: true })
    }

    this.db = new Database(dbPath)
    this.db.pragma('journal_mode = WAL')
    this.db.pragma('foreign_keys = ON')

    await this.runMigrations()
  }

  getDb(): Database.Database {
    if (!this.db) throw new Error('Database not initialized. Call initialize() first.')
    return this.db
  }

  close(): void {
    this.db?.close()
    this.db = null
  }

  private async runMigrations(): Promise<void> {
    const db = this.getDb()

    db.exec(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version INTEGER PRIMARY KEY,
        applied_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
    `)

    const applied = db
      .prepare('SELECT version FROM schema_migrations ORDER BY version')
      .all() as { version: number }[]
    const appliedVersions = new Set(applied.map(r => r.version))

    const migrations = this.getMigrations()
    for (const migration of migrations) {
      if (!appliedVersions.has(migration.version)) {
        db.transaction(() => {
          db.exec(migration.sql)
          db.prepare('INSERT INTO schema_migrations (version) VALUES (?)').run(migration.version)
        })()
        console.log(`Applied migration v${migration.version}`)
      }
    }
  }

  private getMigrations(): Array<{ version: number; sql: string }> {
    return [
      {
        version: 1,
        sql: `
          -- Orgs table
          CREATE TABLE IF NOT EXISTS orgs (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            instance_url TEXT NOT NULL,
            org_type TEXT NOT NULL DEFAULT 'production',
            username TEXT,
            org_id TEXT,
            edition TEXT,
            connected_at TEXT NOT NULL DEFAULT (datetime('now')),
            last_seen_at TEXT,
            auth_type TEXT NOT NULL DEFAULT 'oauth',
            is_active INTEGER NOT NULL DEFAULT 1,
            metadata BLOB
          );

          -- Scans table
          CREATE TABLE IF NOT EXISTS scans (
            id TEXT PRIMARY KEY,
            org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
            status TEXT NOT NULL DEFAULT 'pending',
            scan_types TEXT NOT NULL DEFAULT '[]',
            started_at TEXT,
            completed_at TEXT,
            error TEXT,
            total_findings INTEGER DEFAULT 0,
            critical_count INTEGER DEFAULT 0,
            medium_count INTEGER DEFAULT 0,
            minor_count INTEGER DEFAULT 0,
            tech_debt_count INTEGER DEFAULT 0,
            risk_score REAL DEFAULT 0,
            metadata_count INTEGER DEFAULT 0,
            created_at TEXT NOT NULL DEFAULT (datetime('now'))
          );

          -- Findings table
          CREATE TABLE IF NOT EXISTS findings (
            id TEXT PRIMARY KEY,
            scan_id TEXT NOT NULL REFERENCES scans(id) ON DELETE CASCADE,
            org_id TEXT NOT NULL,
            category TEXT NOT NULL,
            severity TEXT NOT NULL,
            rule_id TEXT NOT NULL,
            title TEXT NOT NULL,
            description TEXT NOT NULL,
            recommendation TEXT,
            metadata_type TEXT,
            metadata_name TEXT,
            metadata_path TEXT,
            line_number INTEGER,
            ai_insight TEXT,
            is_false_positive INTEGER DEFAULT 0,
            is_reviewed INTEGER DEFAULT 0,
            reviewed_by TEXT,
            reviewed_at TEXT,
            created_at TEXT NOT NULL DEFAULT (datetime('now'))
          );

          -- Metadata cache table
          CREATE TABLE IF NOT EXISTS metadata_cache (
            id TEXT PRIMARY KEY,
            org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
            metadata_type TEXT NOT NULL,
            api_name TEXT NOT NULL,
            content BLOB NOT NULL,
            retrieved_at TEXT NOT NULL DEFAULT (datetime('now')),
            expires_at TEXT,
            checksum TEXT,
            UNIQUE(org_id, metadata_type, api_name)
          );

          CREATE INDEX IF NOT EXISTS idx_scans_org_id ON scans(org_id);
          CREATE INDEX IF NOT EXISTS idx_findings_scan_id ON findings(scan_id);
          CREATE INDEX IF NOT EXISTS idx_findings_severity ON findings(severity);
          CREATE INDEX IF NOT EXISTS idx_findings_category ON findings(category);
          CREATE INDEX IF NOT EXISTS idx_metadata_cache_org ON metadata_cache(org_id, metadata_type);
        `,
      },
      {
        version: 2,
        sql: `
          -- AI insights batch table
          CREATE TABLE IF NOT EXISTS ai_batches (
            id TEXT PRIMARY KEY,
            scan_id TEXT NOT NULL REFERENCES scans(id) ON DELETE CASCADE,
            batch_type TEXT NOT NULL,
            input_tokens INTEGER DEFAULT 0,
            output_tokens INTEGER DEFAULT 0,
            cost_usd REAL DEFAULT 0,
            created_at TEXT NOT NULL DEFAULT (datetime('now'))
          );

          -- License table
          CREATE TABLE IF NOT EXISTS license (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            license_key TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'inactive',
            hardware_id TEXT,
            activated_at TEXT,
            expires_at TEXT,
            tier TEXT,
            seats INTEGER DEFAULT 1,
            last_validated_at TEXT
          );
        `,
      },
    ]
  }

  // ─── Query helpers ────────────────────────────────────────────────────────

  run(sql: string, params: unknown[] = []): Database.RunResult {
    return this.getDb().prepare(sql).run(...params)
  }

  get<T = unknown>(sql: string, params: unknown[] = []): T | undefined {
    return this.getDb().prepare(sql).get(...params) as T | undefined
  }

  all<T = unknown>(sql: string, params: unknown[] = []): T[] {
    return this.getDb().prepare(sql).all(...params) as T[]
  }

  transaction<T>(fn: () => T): T {
    return this.getDb().transaction(fn)()
  }
}

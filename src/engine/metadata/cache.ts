import { createHash } from 'crypto'
import { DatabaseService } from '../../../electron/services/database.service'
import type { MetadataTypeName } from './fetcher'

const CACHE_TTL_MS = 60 * 60 * 1000 // 1 hour default

interface CacheRecord {
  id: string
  org_id: string
  metadata_type: string
  api_name: string
  content: string
  retrieved_at: string
  expires_at: string | null
  checksum: string | null
}

export class MetadataCache {
  private db: DatabaseService

  constructor() {
    this.db = DatabaseService.getInstance()
  }

  async get(orgId: string, type: MetadataTypeName, apiName: string): Promise<unknown | null> {
    const row = this.db.get<CacheRecord>(
      `SELECT * FROM metadata_cache
       WHERE org_id = ? AND metadata_type = ? AND api_name = ?
         AND (expires_at IS NULL OR expires_at > datetime('now'))`,
      [orgId, type, apiName]
    )

    if (!row) return null

    try {
      return JSON.parse(row.content)
    } catch {
      return null
    }
  }

  async set(
    orgId: string,
    type: MetadataTypeName,
    apiName: string,
    content: unknown,
    ttlMs: number = CACHE_TTL_MS
  ): Promise<void> {
    const serialized = JSON.stringify(content)
    const checksum = createHash('md5').update(serialized).digest('hex')
    const expiresAt = new Date(Date.now() + ttlMs).toISOString()
    const id = `${orgId}:${type}:${apiName}`

    this.db.run(
      `INSERT OR REPLACE INTO metadata_cache (id, org_id, metadata_type, api_name, content, expires_at, checksum)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [id, orgId, type, apiName, serialized, expiresAt, checksum]
    )
  }

  async invalidate(orgId: string, type?: MetadataTypeName): Promise<void> {
    if (type) {
      this.db.run(
        'DELETE FROM metadata_cache WHERE org_id = ? AND metadata_type = ?',
        [orgId, type]
      )
    } else {
      this.db.run('DELETE FROM metadata_cache WHERE org_id = ?', [orgId])
    }
  }

  async hasChanged(
    orgId: string,
    type: MetadataTypeName,
    apiName: string,
    newContent: unknown
  ): Promise<boolean> {
    const row = this.db.get<CacheRecord>(
      'SELECT checksum FROM metadata_cache WHERE org_id = ? AND metadata_type = ? AND api_name = ?',
      [orgId, type, apiName]
    )

    if (!row) return true

    const newChecksum = createHash('md5').update(JSON.stringify(newContent)).digest('hex')
    return row.checksum !== newChecksum
  }
}

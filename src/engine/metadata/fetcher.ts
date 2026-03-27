import type { Connection } from 'jsforce'

export type MetadataTypeName =
  | 'Profile'
  | 'PermissionSet'
  | 'PermissionSetGroup'
  | 'ApexClass'
  | 'ApexTrigger'
  | 'Flow'
  | 'FlowDefinition'
  | 'LightningComponentBundle'
  | 'AuraDefinitionBundle'
  | 'SharingRules'
  | 'Role'
  | 'ConnectedApp'
  | 'CustomObject'
  | 'NamedCredential'
  | 'ExternalCredential'
  | 'AIApplication'

const CHUNK_SIZE = 10 // Metadata API limit per retrieve call

export interface FetchOptions {
  metadataTypes: MetadataTypeName[]
  onProgress?: (fetched: number, total: number, currentType: string) => void
  abortSignal?: AbortSignal
}

export interface FetchedMetadata {
  type: MetadataTypeName
  fullName: string
  content: unknown
}

export class MetadataFetcher {
  constructor(private conn: Connection) {}

  /**
   * Fetches all metadata of the given types, chunked to respect API limits.
   * Uses listMetadata first to discover all component names, then retrieves in chunks.
   */
  async fetchAll(options: FetchOptions): Promise<FetchedMetadata[]> {
    const { metadataTypes, onProgress, abortSignal } = options
    const results: FetchedMetadata[] = []

    for (const metadataType of metadataTypes) {
      if (abortSignal?.aborted) break

      const members = await this.listMembers(metadataType)
      const total = members.length
      let fetched = 0

      // Process in chunks
      for (let i = 0; i < members.length; i += CHUNK_SIZE) {
        if (abortSignal?.aborted) break

        const chunk = members.slice(i, i + CHUNK_SIZE)
        const items = await this.retrieveChunk(metadataType, chunk)
        results.push(...items)

        fetched = Math.min(i + CHUNK_SIZE, total)
        onProgress?.(fetched, total, metadataType)
      }
    }

    return results
  }

  private async listMembers(metadataType: MetadataTypeName): Promise<string[]> {
    try {
      const result = await this.conn.metadata.list([{ type: metadataType }], '60.0')
      const members = Array.isArray(result) ? result : result ? [result] : []
      return members.map((m: { fullName: string }) => m.fullName).filter(Boolean)
    } catch (err) {
      console.warn(`Failed to list ${metadataType}:`, err)
      return []
    }
  }

  private async retrieveChunk(
    metadataType: MetadataTypeName,
    members: string[]
  ): Promise<FetchedMetadata[]> {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const result = await (this.conn.metadata as any).read(metadataType, members)
      const items = Array.isArray(result) ? result : [result]

      return items.map((item, idx) => ({
        type: metadataType,
        fullName: members[idx] ?? (item as { fullName?: string }).fullName ?? '',
        content: item,
      }))
    } catch (err) {
      console.warn(`Failed to read ${metadataType} chunk:`, err)
      return []
    }
  }

  /**
   * Runs a SOQL query with automatic pagination via queryMore
   */
  async queryAll<T extends object>(soql: string): Promise<T[]> {
    const records: T[] = []
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let result = await (this.conn as any).query(soql) as { records: T[]; done: boolean; nextRecordsUrl?: string }
    records.push(...result.records)

    while (!result.done && result.nextRecordsUrl) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      result = await (this.conn as any).queryMore(result.nextRecordsUrl)
      records.push(...result.records)
    }

    return records
  }
}

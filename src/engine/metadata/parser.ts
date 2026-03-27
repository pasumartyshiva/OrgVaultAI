/**
 * Normalizes raw Salesforce Metadata API responses into typed objects
 * suitable for the analysis engine.
 */

export interface ParsedProfile {
  fullName: string
  userLicense?: string
  userPermissions: Array<{ name: string; enabled: boolean }>
  objectPermissions: Array<{
    object: string
    allowCreate: boolean
    allowRead: boolean
    allowEdit: boolean
    allowDelete: boolean
    modifyAllRecords: boolean
    viewAllRecords: boolean
  }>
  fieldPermissions: Array<{
    field: string
    editable: boolean
    readable: boolean
  }>
  tabVisibilities: Array<{ tab: string; visibility: string }>
}

export interface ParsedPermissionSet {
  fullName: string
  label?: string
  userPermissions: Array<{ name: string; enabled: boolean }>
  objectPermissions: Array<{
    object: string
    allowCreate: boolean
    allowRead: boolean
    allowEdit: boolean
    allowDelete: boolean
    modifyAllRecords: boolean
    viewAllRecords: boolean
  }>
}

export interface ParsedApexClass {
  fullName: string
  body: string
  apiVersion?: string
  status?: string
}

export interface ParsedFlow {
  fullName: string
  label?: string
  processType?: string
  status?: string
  triggerType?: string
  runInMode?: string
  elements: unknown[]
}

export class MetadataParser {
  parseProfile(raw: unknown): ParsedProfile {
    const r = raw as Record<string, unknown>
    return {
      fullName: String(r.fullName ?? ''),
      userLicense: r.userLicense as string | undefined,
      userPermissions: this.normalizeArray(r.userPermissions).map((p) => ({
        name: String((p as Record<string, unknown>).name ?? ''),
        enabled: (p as Record<string, unknown>).enabled === 'true' || (p as Record<string, unknown>).enabled === true,
      })),
      objectPermissions: this.normalizeArray(r.objectPermissions).map((p) => {
        const op = p as Record<string, unknown>
        return {
          object: String(op.object ?? ''),
          allowCreate: this.bool(op.allowCreate),
          allowRead: this.bool(op.allowRead),
          allowEdit: this.bool(op.allowEdit),
          allowDelete: this.bool(op.allowDelete),
          modifyAllRecords: this.bool(op.modifyAllRecords),
          viewAllRecords: this.bool(op.viewAllRecords),
        }
      }),
      fieldPermissions: this.normalizeArray(r.fieldPermissions).map((p) => {
        const fp = p as Record<string, unknown>
        return {
          field: String(fp.field ?? ''),
          editable: this.bool(fp.editable),
          readable: this.bool(fp.readable),
        }
      }),
      tabVisibilities: this.normalizeArray(r.tabVisibilities).map((p) => ({
        tab: String((p as Record<string, unknown>).tab ?? ''),
        visibility: String((p as Record<string, unknown>).visibility ?? ''),
      })),
    }
  }

  parseApexClass(raw: unknown): ParsedApexClass {
    const r = raw as Record<string, unknown>
    return {
      fullName: String(r.fullName ?? ''),
      body: String(r.body ?? ''),
      apiVersion: r.apiVersion as string | undefined,
      status: r.status as string | undefined,
    }
  }

  parseFlow(raw: unknown): ParsedFlow {
    const r = raw as Record<string, unknown>
    return {
      fullName: String(r.fullName ?? ''),
      label: r.label as string | undefined,
      processType: r.processType as string | undefined,
      status: r.status as string | undefined,
      triggerType: r.triggerType as string | undefined,
      runInMode: r.runInMode as string | undefined,
      elements: this.normalizeArray(r.actionCalls ?? r.recordLookups ?? []),
    }
  }

  private normalizeArray(value: unknown): unknown[] {
    if (!value) return []
    if (Array.isArray(value)) return value
    return [value]
  }

  private bool(value: unknown): boolean {
    return value === true || value === 'true'
  }
}

import keytar from 'keytar'

const SERVICE_NAME = 'com.orgvaultai.tokens'

export interface StoredTokens {
  accessToken: string
  refreshToken?: string
  instanceUrl: string
  userId?: string
  orgId?: string
  expiresAt?: number
}

export class KeychainService {
  private static instance: KeychainService

  static getInstance(): KeychainService {
    if (!KeychainService.instance) {
      KeychainService.instance = new KeychainService()
    }
    return KeychainService.instance
  }

  private accountKey(orgId: string): string {
    return `org:${orgId}`
  }

  async storeTokens(orgId: string, tokens: StoredTokens): Promise<void> {
    const account = this.accountKey(orgId)
    const value = JSON.stringify(tokens)
    await keytar.setPassword(SERVICE_NAME, account, value)
  }

  async getTokens(orgId: string): Promise<StoredTokens | null> {
    const account = this.accountKey(orgId)
    const value = await keytar.getPassword(SERVICE_NAME, account)
    if (!value) return null
    try {
      return JSON.parse(value) as StoredTokens
    } catch {
      return null
    }
  }

  async deleteTokens(orgId: string): Promise<boolean> {
    const account = this.accountKey(orgId)
    return keytar.deletePassword(SERVICE_NAME, account)
  }

  async updateAccessToken(orgId: string, accessToken: string, expiresAt?: number): Promise<void> {
    const existing = await this.getTokens(orgId)
    if (!existing) throw new Error(`No tokens found for org: ${orgId}`)
    await this.storeTokens(orgId, { ...existing, accessToken, expiresAt })
  }

  async listOrgs(): Promise<string[]> {
    const credentials = await keytar.findCredentials(SERVICE_NAME)
    return credentials
      .filter(c => c.account.startsWith('org:'))
      .map(c => c.account.replace('org:', ''))
  }

  async isTokenExpired(orgId: string): Promise<boolean> {
    const tokens = await this.getTokens(orgId)
    if (!tokens) return true
    if (!tokens.expiresAt) return false // No expiry set, assume valid
    return Date.now() >= tokens.expiresAt
  }
}

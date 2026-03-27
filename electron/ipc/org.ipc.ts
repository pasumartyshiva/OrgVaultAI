import { ipcMain, BrowserWindow, shell } from 'electron'
import { v4 as uuidv4 } from 'uuid'
import * as http from 'http'
import * as url from 'url'
import * as jsforce from 'jsforce'
import jwt from 'jsonwebtoken'
import { KeychainService } from '../services/keychain.service'
import { DatabaseService } from '../services/database.service'

const keychain = KeychainService.getInstance()
const db = DatabaseService.getInstance()

interface OrgRecord {
  id: string
  name: string
  instance_url: string
  org_type: string
  username: string | null
  org_id: string | null
  edition: string | null
  connected_at: string
  last_seen_at: string | null
  auth_type: string
  is_active: number
  metadata: string | null
}

// ─── OAuth Web Server Flow ─────────────────────────────────────────────────

async function startOAuthFlow(params: { instanceUrl?: string }): Promise<unknown> {
  const instanceUrl = params.instanceUrl || 'https://login.salesforce.com'
  const consumerKey = process.env.SF_CONSUMER_KEY
  const callbackPort = 8787
  const callbackUrl = `http://localhost:${callbackPort}/callback`
  const state = uuidv4()

  if (!consumerKey) {
    throw new Error('SF_CONSUMER_KEY not configured. Please set it in your .env file.')
  }

  return new Promise((resolve, reject) => {
    // Start local HTTP server to catch the OAuth callback
    const server = http.createServer(async (req, res) => {
      if (!req.url?.startsWith('/callback')) return

      const parsed = url.parse(req.url, true)
      const code = parsed.query.code as string
      const returnedState = parsed.query.state as string
      const error = parsed.query.error as string

      if (error) {
        res.writeHead(200, { 'Content-Type': 'text/html' })
        res.end('<html><body><h2>Authentication failed.</h2><p>You can close this window.</p></body></html>')
        server.close()
        reject(new Error(`OAuth error: ${error} — ${parsed.query.error_description}`))
        return
      }

      if (returnedState !== state) {
        res.writeHead(400, { 'Content-Type': 'text/html' })
        res.end('<html><body><h2>Invalid state parameter.</h2></body></html>')
        server.close()
        reject(new Error('OAuth state mismatch — possible CSRF attack'))
        return
      }

      res.writeHead(200, { 'Content-Type': 'text/html' })
      res.end(`
        <html>
          <body style="font-family:sans-serif;text-align:center;padding:60px">
            <h2 style="color:#6272f1">Connected to Salesforce!</h2>
            <p>You can close this window and return to OrgVault AI.</p>
            <script>setTimeout(() => window.close(), 2000)</script>
          </body>
        </html>
      `)
      server.close()

      try {
        const orgData = await exchangeCodeForTokens(instanceUrl, consumerKey, code, callbackUrl)
        resolve(orgData)
      } catch (err) {
        reject(err)
      }
    })

    server.listen(callbackPort, '127.0.0.1', () => {
      const authUrl =
        `${instanceUrl}/services/oauth2/authorize` +
        `?response_type=code` +
        `&client_id=${encodeURIComponent(consumerKey)}` +
        `&redirect_uri=${encodeURIComponent(callbackUrl)}` +
        `&state=${state}` +
        `&scope=api+refresh_token+offline_access`

      shell.openExternal(authUrl)
    })

    server.on('error', (err) => {
      reject(new Error(`Failed to start OAuth callback server: ${err.message}`))
    })

    // Timeout after 5 minutes
    setTimeout(() => {
      server.close()
      reject(new Error('OAuth flow timed out after 5 minutes'))
    }, 300000)
  })
}

async function exchangeCodeForTokens(
  instanceUrl: string,
  consumerKey: string,
  code: string,
  callbackUrl: string
): Promise<unknown> {
  const conn = new jsforce.Connection({
    oauth2: {
      loginUrl: instanceUrl,
      clientId: consumerKey,
      clientSecret: process.env.SF_CONSUMER_SECRET,
      redirectUri: callbackUrl,
    },
  })

  await conn.authorize(code)

  const identity = await conn.identity()
  const orgId = uuidv4()

  const tokens = {
    accessToken: conn.accessToken!,
    refreshToken: conn.refreshToken ?? undefined,
    instanceUrl: conn.instanceUrl,
    userId: identity.user_id,
    orgId: identity.organization_id,
  }

  await keychain.storeTokens(orgId, tokens)

  const orgRecord = {
    id: orgId,
    name: identity.display_name ?? identity.username,
    instance_url: conn.instanceUrl,
    org_type: 'production',
    username: identity.username,
    org_id: identity.organization_id,
    edition: null,
    auth_type: 'oauth',
    is_active: 1,
    metadata: null,
  }

  db.run(
    `INSERT OR REPLACE INTO orgs (id, name, instance_url, org_type, username, org_id, edition, auth_type, is_active, metadata)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [orgRecord.id, orgRecord.name, orgRecord.instance_url, orgRecord.org_type,
     orgRecord.username, orgRecord.org_id, orgRecord.edition, orgRecord.auth_type,
     orgRecord.is_active, orgRecord.metadata]
  )

  return { success: true, org: orgRecord }
}

// ─── JWT Bearer Flow ───────────────────────────────────────────────────────

async function connectJwt(params: {
  instanceUrl: string
  consumerKey: string
  privateKey: string
  username: string
}): Promise<unknown> {
  const { instanceUrl, consumerKey, privateKey, username } = params

  const tokenEndpoint = `${instanceUrl}/services/oauth2/token`
  const audience = instanceUrl.includes('sandbox') || instanceUrl.includes('test')
    ? 'https://test.salesforce.com'
    : 'https://login.salesforce.com'

  const jwtPayload = {
    iss: consumerKey,
    sub: username,
    aud: audience,
    exp: Math.floor(Date.now() / 1000) + 300,
  }

  const jwtToken = jwt.sign(jwtPayload, privateKey, { algorithm: 'RS256' })

  const response = await fetch(tokenEndpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwtToken,
    }),
  })

  if (!response.ok) {
    const error = await response.json() as { error_description?: string; error?: string }
    throw new Error(error.error_description ?? error.error ?? 'JWT authentication failed')
  }

  const tokenData = await response.json() as {
    access_token: string
    instance_url: string
    id: string
  }

  const orgId = uuidv4()
  await keychain.storeTokens(orgId, {
    accessToken: tokenData.access_token,
    instanceUrl: tokenData.instance_url,
  })

  const orgRecord = {
    id: orgId,
    name: username,
    instance_url: tokenData.instance_url,
    org_type: 'production',
    username,
    org_id: null,
    edition: null,
    auth_type: 'jwt',
    is_active: 1,
    metadata: null,
  }

  db.run(
    `INSERT OR REPLACE INTO orgs (id, name, instance_url, org_type, username, org_id, edition, auth_type, is_active, metadata)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [orgRecord.id, orgRecord.name, orgRecord.instance_url, orgRecord.org_type,
     orgRecord.username, orgRecord.org_id, orgRecord.edition, orgRecord.auth_type,
     orgRecord.is_active, orgRecord.metadata]
  )

  return { success: true, org: orgRecord }
}

// ─── Register IPC Handlers ─────────────────────────────────────────────────

export function registerOrgIpc(): void {
  ipcMain.handle('org:connect-oauth', async (_event, params: { instanceUrl?: string }) => {
    try {
      return await startOAuthFlow(params)
    } catch (err) {
      return { success: false, error: (err as Error).message }
    }
  })

  ipcMain.handle('org:connect-jwt', async (_event, params: {
    instanceUrl: string; consumerKey: string; privateKey: string; username: string
  }) => {
    try {
      return await connectJwt(params)
    } catch (err) {
      return { success: false, error: (err as Error).message }
    }
  })

  ipcMain.handle('org:disconnect', async (_event, orgId: string) => {
    try {
      await keychain.deleteTokens(orgId)
      db.run('UPDATE orgs SET is_active = 0 WHERE id = ?', [orgId])
      return { success: true }
    } catch (err) {
      return { success: false, error: (err as Error).message }
    }
  })

  ipcMain.handle('org:list', async () => {
    try {
      const orgs = db.all<OrgRecord>('SELECT * FROM orgs WHERE is_active = 1 ORDER BY connected_at DESC')
      return { success: true, orgs }
    } catch (err) {
      return { success: false, error: (err as Error).message }
    }
  })

  ipcMain.handle('org:test-connection', async (_event, orgId: string) => {
    try {
      const tokens = await keychain.getTokens(orgId)
      if (!tokens) return { success: false, error: 'No tokens found' }

      const conn = new jsforce.Connection({
        instanceUrl: tokens.instanceUrl,
        accessToken: tokens.accessToken,
      })

      const identity = await conn.identity()
      db.run('UPDATE orgs SET last_seen_at = datetime(\'now\') WHERE id = ?', [orgId])

      return { success: true, identity }
    } catch (err) {
      return { success: false, error: (err as Error).message }
    }
  })

  ipcMain.handle('org:get-info', async (_event, orgId: string) => {
    try {
      const org = db.get<OrgRecord>('SELECT * FROM orgs WHERE id = ?', [orgId])
      if (!org) return { success: false, error: 'Org not found' }
      return { success: true, org }
    } catch (err) {
      return { success: false, error: (err as Error).message }
    }
  })
}

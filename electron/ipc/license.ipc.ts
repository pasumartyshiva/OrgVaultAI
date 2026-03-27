import { ipcMain } from 'electron'
import { DatabaseService } from '../services/database.service'
import { getHardwareId } from '../../src/license/hardware'

const db = DatabaseService.getInstance()

interface LicenseRecord {
  id: number
  license_key: string
  status: string
  hardware_id: string | null
  activated_at: string | null
  expires_at: string | null
  tier: string | null
  seats: number
  last_validated_at: string | null
}

export function registerLicenseIpc(): void {
  ipcMain.handle('license:get-hardware-id', async () => {
    try {
      const hwId = await getHardwareId()
      return { success: true, hardwareId: hwId }
    } catch (err) {
      return { success: false, error: (err as Error).message }
    }
  })

  ipcMain.handle('license:validate', async () => {
    try {
      if (process.env.DEV_BYPASS_LICENSE === 'true') {
        return { success: true, status: 'active', tier: 'dev', bypassMode: true }
      }

      const license = db.get<LicenseRecord>('SELECT * FROM license WHERE id = 1')
      if (!license) return { success: true, status: 'inactive' }

      // Check expiry
      if (license.expires_at && new Date(license.expires_at) < new Date()) {
        db.run('UPDATE license SET status = \'expired\' WHERE id = 1')
        return { success: true, status: 'expired' }
      }

      // Re-validate with license server if last validation was >24h ago
      const lastValidated = license.last_validated_at ? new Date(license.last_validated_at) : null
      const needsRevalidation = !lastValidated ||
        (Date.now() - lastValidated.getTime()) > 24 * 60 * 60 * 1000

      if (needsRevalidation && license.status === 'active') {
        try {
          await revalidateWithServer(license.license_key)
          db.run('UPDATE license SET last_validated_at = datetime(\'now\') WHERE id = 1')
        } catch {
          // Allow offline grace period (7 days)
          if (lastValidated && (Date.now() - lastValidated.getTime()) > 7 * 24 * 60 * 60 * 1000) {
            return { success: true, status: 'offline_grace_expired' }
          }
        }
      }

      return {
        success: true,
        status: license.status,
        tier: license.tier,
        expiresAt: license.expires_at,
        seats: license.seats,
      }
    } catch (err) {
      return { success: false, error: (err as Error).message }
    }
  })

  ipcMain.handle('license:activate', async (_event, licenseKey: string) => {
    try {
      const hwId = await getHardwareId()
      const serverUrl = process.env.LICENSE_SERVER_URL ?? 'https://license.orgvaultai.com/v1'

      const response = await fetch(`${serverUrl}/activate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ licenseKey, hardwareId: hwId }),
      })

      if (!response.ok) {
        const error = await response.json() as { message?: string }
        throw new Error(error.message ?? 'Activation failed')
      }

      const data = await response.json() as {
        tier: string
        seats: number
        expiresAt: string
      }

      db.run(
        `INSERT OR REPLACE INTO license (id, license_key, status, hardware_id, activated_at, expires_at, tier, seats, last_validated_at)
         VALUES (1, ?, 'active', ?, datetime('now'), ?, ?, ?, datetime('now'))`,
        [licenseKey, hwId, data.expiresAt, data.tier, data.seats]
      )

      return { success: true, tier: data.tier, expiresAt: data.expiresAt }
    } catch (err) {
      return { success: false, error: (err as Error).message }
    }
  })

  ipcMain.handle('license:deactivate', async () => {
    try {
      db.run('DELETE FROM license WHERE id = 1')
      return { success: true }
    } catch (err) {
      return { success: false, error: (err as Error).message }
    }
  })

  ipcMain.handle('license:get-status', async () => {
    try {
      const license = db.get<LicenseRecord>('SELECT * FROM license WHERE id = 1')
      if (!license) return { success: true, status: 'inactive' }
      return {
        success: true,
        status: license.status,
        tier: license.tier,
        expiresAt: license.expires_at,
        activatedAt: license.activated_at,
        seats: license.seats,
      }
    } catch (err) {
      return { success: false, error: (err as Error).message }
    }
  })
}

async function revalidateWithServer(licenseKey: string): Promise<void> {
  const hwId = await getHardwareId()
  const serverUrl = process.env.LICENSE_SERVER_URL ?? 'https://license.orgvaultai.com/v1'

  const response = await fetch(`${serverUrl}/validate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ licenseKey, hardwareId: hwId }),
  })

  if (!response.ok) throw new Error('License validation failed')
}

import { getHardwareId } from './hardware'

const LICENSE_SERVER = process.env.LICENSE_SERVER_URL ?? 'https://license.orgvaultai.com/v1'

export interface LicenseInfo {
  status: 'active' | 'inactive' | 'expired' | 'invalid'
  tier: 'starter' | 'professional' | 'enterprise'
  seats: number
  expiresAt: string
  features: string[]
}

export interface ActivateResponse {
  success: boolean
  license?: LicenseInfo
  error?: string
}

export async function activateLicense(licenseKey: string): Promise<ActivateResponse> {
  const hwId = await getHardwareId()

  const response = await fetch(`${LICENSE_SERVER}/activate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ licenseKey, hardwareId: hwId }),
    signal: AbortSignal.timeout(10000),
  })

  if (!response.ok) {
    const error = await response.json() as { message?: string }
    return { success: false, error: error.message ?? `HTTP ${response.status}` }
  }

  const data = await response.json() as LicenseInfo
  return { success: true, license: data }
}

export async function validateLicense(licenseKey: string): Promise<boolean> {
  const hwId = await getHardwareId()

  try {
    const response = await fetch(`${LICENSE_SERVER}/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ licenseKey, hardwareId: hwId }),
      signal: AbortSignal.timeout(10000),
    })
    return response.ok
  } catch {
    return false
  }
}

export async function deactivateLicense(licenseKey: string): Promise<void> {
  const hwId = await getHardwareId()

  await fetch(`${LICENSE_SERVER}/deactivate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ licenseKey, hardwareId: hwId }),
    signal: AbortSignal.timeout(10000),
  })
}

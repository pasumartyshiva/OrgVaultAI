import { createHash } from 'crypto'
import { execSync } from 'child_process'
import os from 'os'

/**
 * Generates a stable hardware fingerprint based on:
 * - macOS serial number (primary)
 * - Fallback: hostname + CPU model + memory
 */
export async function getHardwareId(): Promise<string> {
  try {
    // macOS: use IOPlatformSerialNumber
    const serial = execSync(
      'ioreg -rd1 -c IOPlatformExpertDevice | awk \'/IOPlatformSerialNumber/ { split($0, line, "\\""); printf("%s\\n", line[4]); }\'',
      { encoding: 'utf-8', timeout: 5000 }
    ).trim()

    if (serial && serial.length > 4) {
      return hashId(`mac:${serial}`)
    }
  } catch {
    // Fall through to fallback
  }

  // Fallback fingerprint
  const cpus = os.cpus()
  const raw = [
    os.hostname(),
    cpus[0]?.model ?? 'unknown',
    String(os.totalmem()),
    os.arch(),
    os.platform(),
  ].join('|')

  return hashId(`fallback:${raw}`)
}

function hashId(input: string): string {
  const hash = createHash('sha256').update(input).digest('hex')
  // Format as XXXX-XXXX-XXXX-XXXX
  const segments = [
    hash.slice(0, 4).toUpperCase(),
    hash.slice(4, 8).toUpperCase(),
    hash.slice(8, 12).toUpperCase(),
    hash.slice(12, 16).toUpperCase(),
  ]
  return segments.join('-')
}

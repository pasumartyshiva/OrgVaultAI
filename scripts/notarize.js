/**
 * OrgVault AI — macOS Notarization Script
 *
 * Runs after electron-builder signs the app (afterSign hook).
 * Notarization is required for distributing outside the Mac App Store on macOS 10.15+.
 *
 * OWNER SETUP REQUIRED:
 *   1. Join Apple Developer Program (developer.apple.com)
 *   2. Create an app-specific password at appleid.apple.com
 *   3. Set these environment variables before building:
 *
 *      APPLE_ID=your@apple.id
 *      APPLE_ID_PASSWORD=xxxx-xxxx-xxxx-xxxx   (app-specific password)
 *      APPLE_TEAM_ID=XXXXXXXXXX                (10-char team ID)
 *
 *   4. Build: npm run build:mac
 *
 * This script is called automatically by electron-builder via the
 * `afterSign` hook in electron-builder.config.js.
 */

const { notarize } = require('@electron/notarize')
const path = require('path')

exports.default = async function notarizing(context) {
  const { electronPlatformName, appOutDir } = context

  // Only notarize on macOS builds
  if (electronPlatformName !== 'darwin') return

  // Skip if credentials not configured (dev builds)
  if (!process.env.APPLE_ID || !process.env.APPLE_ID_PASSWORD || !process.env.APPLE_TEAM_ID) {
    console.log('⚠  Skipping notarization — Apple credentials not configured.')
    console.log('   Set APPLE_ID, APPLE_ID_PASSWORD, and APPLE_TEAM_ID to enable notarization.')
    return
  }

  const appName = context.packager.appInfo.productFilename
  const appPath = path.join(appOutDir, `${appName}.app`)

  console.log(`\n🔏 Notarizing ${appName}...`)
  console.log(`   App path: ${appPath}`)
  console.log(`   Apple ID: ${process.env.APPLE_ID}`)
  console.log(`   Team ID:  ${process.env.APPLE_TEAM_ID}`)

  try {
    await notarize({
      tool: 'notarytool',
      appPath,
      appleId: process.env.APPLE_ID,
      appleIdPassword: process.env.APPLE_ID_PASSWORD,
      teamId: process.env.APPLE_TEAM_ID,
    })
    console.log('✅ Notarization complete')
  } catch (err) {
    console.error('❌ Notarization failed:', err.message)
    // Don't throw — allow build to complete even if notarization fails
    // Remove this in production to enforce notarization
    console.warn('   Build will continue without notarization.')
  }
}

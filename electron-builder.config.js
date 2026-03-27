/**
 * @type {import('electron-builder').Configuration}
 */
module.exports = {
  appId: 'com.orgvaultai.app',
  productName: 'OrgVault AI',
  copyright: 'Copyright © 2024 OrgVault AI',
  asar: true,
  asarUnpack: [
    'node_modules/better-sqlite3/**',
    'node_modules/keytar/**',
    'node_modules/puppeteer-core/**',
  ],
  files: [
    'dist/**',
    'dist-electron/**',
    'node_modules/**',
    '!node_modules/.cache',
  ],
  directories: {
    output: 'release',
    buildResources: 'assets',
  },
  mac: {
    category: 'public.app-category.developer-tools',
    icon: 'assets/icon.icns',
    hardenedRuntime: true,
    gatekeeperAssess: false,
    entitlements: 'assets/entitlements.mac.plist',
    entitlementsInherit: 'assets/entitlements.mac.plist',
    target: [
      { target: 'dmg', arch: ['x64', 'arm64'] },
      { target: 'zip', arch: ['x64', 'arm64'] },
    ],
  },
  dmg: {
    contents: [
      { x: 130, y: 220 },
      { x: 410, y: 220, type: 'link', path: '/Applications' },
    ],
    window: { width: 540, height: 380 },
  },
  publish: {
    provider: 'github',
    owner: 'orgvaultai',
    repo: 'orgvault-ai',
    releaseType: 'release',
  },
  extraMetadata: {
    main: 'dist-electron/main.js',
  },
}

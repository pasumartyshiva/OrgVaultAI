/**
 * OrgVault AI — Engine IP Protection Script
 *
 * Compiles engine modules to V8 bytecode (.jsc) using bytenode.
 * Run AFTER `vite build && tsc -p tsconfig.main.json` and BEFORE electron-builder.
 *
 * Usage: node scripts/protect.js
 *
 * What this protects:
 *   - src/engine/**\/*.js  → .jsc (analysis rules, scoring weights, rule definitions)
 *   - src/license/**\/*.js → .jsc (license validation logic)
 *
 * After compilation:
 *   - .js files are replaced by .jsc counterparts in dist/
 *   - electron-builder bundles .jsc into ASAR
 *   - The main entry point uses bytenode to require .jsc files at runtime
 */

const { execSync } = require('child_process')
const fs = require('fs')
const path = require('path')

const DIST_ENGINE = path.join(__dirname, '..', 'dist', 'engine')
const DIST_LICENSE = path.join(__dirname, '..', 'dist', 'license')

const PROTECT_DIRS = [DIST_ENGINE, DIST_LICENSE]

function findJsFiles(dir) {
  if (!fs.existsSync(dir)) return []
  const results = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      results.push(...findJsFiles(fullPath))
    } else if (entry.isFile() && entry.name.endsWith('.js')) {
      results.push(fullPath)
    }
  }
  return results
}

function compileToBytenode(jsFile) {
  const jscFile = jsFile.replace(/\.js$/, '.jsc')
  try {
    // Use bytenode CLI to compile
    execSync(`npx bytenode --compile "${jsFile}"`, { stdio: 'pipe' })

    // Verify .jsc was created
    if (!fs.existsSync(jscFile)) {
      console.warn(`  ⚠ Bytecode not created for ${path.basename(jsFile)}, skipping`)
      return false
    }

    // Replace .js content with a loader that requires the .jsc
    const relativePath = './' + path.basename(jscFile)
    const loaderContent = `// OrgVault AI — Bytecode-compiled module\nrequire('bytenode');\nmodule.exports = require('${relativePath}');\n`
    fs.writeFileSync(jsFile, loaderContent, 'utf-8')

    console.log(`  ✓ Compiled: ${path.relative(path.join(__dirname, '..'), jsFile)}`)
    return true
  } catch (err) {
    console.warn(`  ⚠ Failed to compile ${path.basename(jsFile)}: ${err.message}`)
    return false
  }
}

function run() {
  console.log('\n🔐 OrgVault AI — Engine Protection\n')
  console.log('Compiling engine modules to V8 bytecode...\n')

  let compiled = 0
  let skipped = 0

  for (const dir of PROTECT_DIRS) {
    const files = findJsFiles(dir)
    if (files.length === 0) {
      console.log(`  ℹ No JS files found in ${path.relative(path.join(__dirname, '..'), dir)}`)
      continue
    }

    console.log(`Processing ${path.relative(path.join(__dirname, '..'), dir)}/`)
    for (const file of files) {
      const ok = compileToBytenode(file)
      if (ok) compiled++
      else skipped++
    }
  }

  console.log(`\n✅ Done: ${compiled} files compiled, ${skipped} skipped`)
  console.log('\nNote: Run electron-builder after this script.\n')
}

run()

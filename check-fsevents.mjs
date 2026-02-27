/**
 * Verifies whether fsevents actually delivers file change events.
 *
 * fsevents 2.3.3 ships a pre-built .node binary that may be incompatible
 * with newer macOS versions. The binary loads successfully and exposes the
 * expected API, but `fsevents.watch()` silently fails to deliver events.
 * Meanwhile `fs.watch()` (kqueue-based) works correctly.
 */

import { createRequire } from 'node:module'
import { writeFileSync, readFileSync, mkdirSync, rmSync, watch as fsWatch } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))

// Prepare test directory
const testDir = join(__dirname, 'tmp-fsevents-test')
mkdirSync(testDir, { recursive: true })
const testFile = join(testDir, 'test.txt')
writeFileSync(testFile, 'initial')

console.log('macOS:', process.platform, process.arch)
console.log('Node:', process.version)
console.log()

// Test 1: fs.watch (kqueue)
let fsWatchFired = false
const watcher = fsWatch(testFile, () => { fsWatchFired = true })

// Test 2: fsevents
let fsevents
let fseventsFired = false
let stopFsevents

try {
  const require = createRequire(import.meta.url)
  fsevents = require('fsevents')
  console.log('fsevents loaded: yes')
  console.log('fsevents.watch:', typeof fsevents.watch)
  stopFsevents = fsevents.watch(testDir, (_path, _flags) => {
    fseventsFired = true
  })
  console.log('fsevents watcher started: yes')
} catch (e) {
  console.log('fsevents not available:', e.message)
}

// Wait for watchers to settle
await new Promise(r => setTimeout(r, 1000))

// Edit the file
writeFileSync(testFile, 'modified-' + Date.now())
console.log('\nFile written, waiting for events...\n')

// Wait for events
await new Promise(r => setTimeout(r, 3000))

console.log('Results:')
console.log('  fs.watch (kqueue) detected change:', fsWatchFired)
console.log('  fsevents detected change:         ', fseventsFired)
console.log()

if (fsWatchFired && !fseventsFired) {
  console.log('BUG CONFIRMED: fsevents.watch() silently fails to deliver events.')
  console.log('fs.watch() (kqueue) works correctly.')
  console.log()
  console.log('Impact: Any tool using chokidar with useFsEvents:true (Vite, Storybook,')
  console.log('webpack-dev-server, etc.) will miss file changes on this macOS version.')
  console.log()
  console.log('Workaround: Set server.watch.useFsEvents = false in Vite config')
} else if (fsWatchFired && fseventsFired) {
  console.log('Both watchers work correctly. Bug not reproduced on this system.')
} else {
  console.log('Unexpected result — neither watcher may be working correctly.')
}

// Cleanup
watcher.close()
if (stopFsevents) stopFsevents()
rmSync(testDir, { recursive: true })

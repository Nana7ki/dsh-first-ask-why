// The in-memory smoke test calls apply() directly. Check the separate path
// DSH actually follows from package.json to a mounted bundle.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { name } from '../lib/index.js'

const root = new URL('../', import.meta.url)
const pkg = JSON.parse(readFileSync(new URL('package.json', root), 'utf8'))
assert.equal(pkg.name, name)
assert.equal(pkg.dsh.manifestVersion, 1)
const patch = pkg.dsh.bundle.patch
assert.equal(patch, './cordis.patch.yml')
assert.equal(pkg.exports[patch], patch)
assert.ok(pkg.files.includes(patch.slice(2)))
assert.equal(pkg.exports['.'], './lib/index.js')
assert.ok(pkg.files.includes('lib/'))

// Keep this single-entry YAML file small and dependency-free. A syntactically
// valid empty list also installs successfully but exposes no tool.
const lines = readFileSync(new URL(patch, root), 'utf8')
  .split(/\r?\n/).filter(line => line.trim() && !line.trim().startsWith('#'))
assert.deepEqual(lines, ['- insert:', '    - id: ' + name, '      name: ' + name],
  'the bundle must mount its exported plugin exactly once')
console.log('PASS: bundle mounts ' + name + ' once')

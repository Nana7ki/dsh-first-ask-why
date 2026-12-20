import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { loadDefineTool } from '../lib/toolkit.js'
import test from 'node:test'
import { anchorFilePath, apply, clearAnchor, formatPromptBlock, readAnchor, writeAnchor } from '../lib/index.js'

function workspace(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'why-tests-'))
  t.after(() => rmSync(cwd, { force: true, recursive: true }))
  return cwd
}

function mount(context, config) {
  const entries = {}
  apply({
    effect: fn => fn(),
    systemPrompt: { context(entry) { entries.hook = entry } },
    tools: { register(tool) { entries.tool = tool } },
    ...context,
  }, config)
  return entries
}

test('invalid files are ignored on read, and valid plain JSON is preserved', t => {
  const cwd = workspace(t)
  const file = anchorFilePath(cwd)
  assert.equal(file, join(cwd, '.first-ask-why.json'))
  assert.equal(readAnchor(cwd), null)
  for (const raw of ['{', 'null', '"text"', '{}', '[]', '{"why":" ","use":""}']) {
    writeFileSync(file, raw)
    assert.equal(readAnchor(cwd), null)
    assert.equal(readFileSync(file, 'utf8'), raw)
  }
  writeFileSync(file, '{"why":"  find  duplicates ","use":"compare\\nrows"}')
  const record = readAnchor(cwd)
  assert.deepEqual(record, { version: 1, why: 'find duplicates', use: 'compare rows', dont: '', updatedAt: '' })
  assert.doesNotMatch(formatPromptBlock(record), /边界红线/)
  assert.equal(clearAnchor(cwd).existed, true)
  assert.equal(clearAnchor(cwd).existed, false)
  assert.equal(writeAnchor(cwd, { why: '', use: 'ok' }).ok, false)
  assert.equal(writeAnchor(cwd, { why: 'ok', use: '  ' }).ok, false)
  assert.equal(existsSync(file), false)
  const saved = writeAnchor(cwd, { why: 'x'.repeat(81), use: 'compare rows' })
  assert.equal(saved.record.why, 'x'.repeat(79) + '…')
  assert.deepEqual(readAnchor(cwd), saved.record)
})

test('a profile override keeps an existing custom card and an order of zero', async t => {
  const cwd = workspace(t)
  const filename = '.custom-why.json'
  const { hook, tool } = mount({}, { filename, order: 0 })
  assert.equal(hook.order, 0)
  assert.equal(hook.interpolate, false)
  assert.equal(hook.text({ cwd }), '')
  const args = { action: 'set', why: 'keep literal {{value}}', use: 'review' }
  const { report } = await tool.execute(args, { cwd })
  assert.match(report, /custom-why/)
  assert.ok(!existsSync(anchorFilePath(cwd)))
  const text = hook.text({ scope: { session: { header: { cwd } } } })
  assert.match(text, /keep literal \{\{value\}\}/)
  assert.equal((await tool.execute({ action: 'show' }, { cwd })).report, text)
  assert.match((await tool.execute({ action: 'clear' }, { cwd })).report, /已清空/)
  assert.match((await tool.execute({ action: 'clear' }, { cwd })).report, /本来就没有/)
  assert.equal(existsSync(join(cwd, filename)), false)
})

test('failed workspace lookup injects nothing and unsupported actions do not write', async t => {
  const cwd = workspace(t)
  const { hook, tool } = mount({ get() { throw new Error('session unavailable') } })
  assert.equal(hook.text({ session: { header: { cwd } } }), '')
  for (const args of [undefined, { action: 'unknown' }]) {
    assert.match((await tool.execute(args, { cwd })).report, /不支持/)
  }
  assert.equal(existsSync(anchorFilePath(cwd)), false)
})

test('prefer the host helper when present and support standalone tests without the SDK', async () => {
  const input = { name: 'test' }
  const factory = spec => ({ wrapped: spec })
  assert.equal(await loadDefineTool(() => ({ defineTool: factory })), factory)
  assert.equal((await loadDefineTool(() => ({})))(input), input)
  const missing = Object.assign(new Error('missing SDK'), { code: 'ERR_MODULE_NOT_FOUND' })
  assert.equal((await loadDefineTool(() => Promise.reject(missing)))(input), input)
  await assert.rejects(loadDefineTool(() => Promise.reject(new Error('invalid SDK'))), /invalid SDK/)
})

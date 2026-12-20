import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply, name, inject } from '../lib/index.js'

const dirA = mkdtempSync(join(tmpdir(), 'dsh-faw-a-'))
const dirB = mkdtempSync(join(tmpdir(), 'dsh-faw-b-'))

try {
  // 1. Metadata & exports
  assert.equal(name, 'dsh-first-ask-why')
  assert.deepEqual(inject, ['systemPrompt', 'tools'])

  let promptEntry = null
  let registeredTool = null

  const mockCtx = {
    effect(fn) { fn() },
    systemPrompt: { context(entry) { promptEntry = entry } },
    tools: { register(tool) { registeredTool = tool } },
  }

  apply(mockCtx)
  assert.ok(promptEntry && promptEntry.name === 'first-ask-why:anchor', 'prompt hook registered')
  assert.ok(registeredTool && registeredTool.name === 'first_ask_why', 'first_ask_why tool registered')

  const ctxA = { agent: { session: { header: { cwd: dirA } } } }
  const ctxB = { agent: { session: { header: { cwd: dirB } } } }

  // 2. Zero anchor => 0 tokens injected
  assert.equal(promptEntry.text(ctxA), '', 'must inject 0 chars when no anchor exists')

  // 3. Show when empty
  const emptyShow = await registeredTool.execute({ action: 'show' }, ctxA)
  assert.match(emptyShow.report, /还没有可用的 WHY 锚点/)

  // 4. Set anchor in workspace A
  const setRes = await registeredTool.execute(
    {
      action: 'set',
      why: '防止聊久了忘记最初目标开始乱加功能',
      use: '给个人日常任务提供一句话防跑偏刹车',
      dont: '不修改用户原有业务目录，不引入重依赖',
    },
    ctxA,
  )
  assert.match(setRes.report, /已立下 WHY 锚点/)
  assert.ok(existsSync(join(dirA, '.first-ask-why.json')), 'anchor file written in dirA')

  // 5. Active anchor => compact prompt injected in A
  const injectedA = promptEntry.text(ctxA)
  assert.match(injectedA, /First-Ask-Why/)
  assert.match(injectedA, /防止聊久了忘记最初目标/)
  assert.match(injectedA, /不修改用户原有业务目录/)
  assert.ok(injectedA.length <= 320, `injected length must stay <= 320, got ${injectedA.length}`)

  // 6. Multi-workspace isolation: dirB stays 0 tokens
  assert.equal(promptEntry.text(ctxB), '', 'workspace B must remain isolated at 0 chars')

  // 7. Over-long text auto-clipping keeps prompt strictly bounded
  await registeredTool.execute(
    {
      action: 'set',
      why: '长'.repeat(200),
      use: '用'.repeat(200),
      dont: '禁'.repeat(200),
    },
    ctxA,
  )
  const clipped = promptEntry.text(ctxA)
  assert.ok(clipped.length <= 320, `clipped prompt exceeded 320 chars: ${clipped.length}`)

  // 8. Corrupt JSON safety => never crashes host
  writeFileSync(join(dirA, '.first-ask-why.json'), '{broken-json', 'utf-8')
  assert.equal(promptEntry.text(ctxA), '', 'corrupt file must degrade safely to empty string')

  // 9. Clear anchor => back to 0 tokens & file removed
  const clearRes = await registeredTool.execute({ action: 'clear' }, ctxA)
  assert.match(clearRes.report, /已清空/)
  assert.equal(existsSync(join(dirA, '.first-ask-why.json')), false)
  assert.equal(promptEntry.text(ctxA), '', 'after clear must return to 0 chars')

  // 10. Validation & render output contract
  const badSet = await registeredTool.execute({ action: 'set', why: 'only why' }, ctxA)
  assert.match(badSet.report, /设置失败/)
  const rendered = registeredTool.output.render({}, badSet)
  assert.equal(rendered[0].type, 'text')
  assert.equal(rendered[0].text, badSet.report)

  // 11. A host can switch workspaces without changing session.header.cwd.
  const session = ctxA.agent.session
  const firstFile = join(dirA, '.first-ask-why.json')
  const otherFile = join(dirB, '.first-ask-why.json')
  const input = { action: 'set', why: 'A-only', use: 'private to A' }
  let current = dirA
  let remote = false
  const service = {
    get(s) { assert.equal(s, session); return current },
    host(s) { assert.equal(s, session); return remote },
  }
  apply({ ...mockCtx, get(key) { assert.equal(key, 'workingDirectory'); return service } })
  const run = (action, context = ctxA) => registeredTool.execute({ action }, context)
  await registeredTool.execute(input, ctxA)
  const saved = readFileSync(firstFile)
  current = dirB
  assert.match((await run('show')).report, /还没有/)
  assert.equal(promptEntry.text({ session }), '')
  await registeredTool.execute({ ...input, why: 'B-only', use: 'private to B' }, ctxA)
  assert.ok(existsSync(otherFile))
  assert.match(promptEntry.text({ agent: ctxA.agent }), /B-only/)
  assert.match((await run('clear')).report, /已清空/)
  assert.equal(existsSync(otherFile), false)
  assert.deepEqual(readFileSync(firstFile), saved)
  current = dirA
  assert.match(promptEntry.text({ session }), /A-only/)

  // 12. Unknown or remote directories must never fall through to a local file.
  remote = true
  assert.equal(promptEntry.text(ctxA), '')
  assert.match((await run('clear')).report, /本地工作区/)
  remote = false
  assert.match((await run('clear', { ...ctxA, host: {} })).report, /本地工作区/)
  for (const input of [{}, { cwd: '.' }, { cwd: '//share/project' }]) {
    assert.equal(promptEntry.text(input), '')
    assert.match((await run('clear', input)).report, /本地工作区/)
  }
  assert.deepEqual(readFileSync(firstFile), saved)
  assert.match((await run('clear')).report, /已清空/)
  console.log('PASS: all 12 smoke tests succeeded for dsh-first-ask-why')
} finally {
  rmSync(dirA, { recursive: true, force: true })
  rmSync(dirB, { recursive: true, force: true })
}

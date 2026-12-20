/**
 * dsh-first-ask-why
 *
 * A lightweight, zero-dependency DeepSeek Harness plugin that keeps your agent
 * anchored to the original WHY behind a task — without nagging forms or heavy token tax.
 *
 * Design principles:
 *   1. No anchor file => 0 tokens injected.
 *   2. The reminder is capped at 320 characters; the tool schema is separate.
 *   3. Single tool slot (`first_ask_why`) with actions: set / show / clear.
 *   4. Per-workspace plain readable JSON (`.first-ask-why.json`), zero database.
 *   5. Never modifies or deletes user project files; corrupt JSON degrades safely.
 */
import { existsSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import { isAbsolute, join, resolve } from 'node:path'
import { defineTool } from './toolkit.js'

export const name = 'dsh-first-ask-why'
export const inject = ['systemPrompt', 'tools']

const DEFAULT_FILENAME = '.first-ask-why.json'
const MAX_FIELD_CHARS = 80
const MAX_INJECT_CHARS = 320

function clip(text, max = MAX_FIELD_CHARS) {
  const clean = String(text ?? '').replace(/\s+/g, ' ').trim()
  if (!clean) return ''
  return clean.length <= max ? clean : clean.slice(0, max - 1) + '…'
}

function resolveCwd(ctx, input) {
  // Session headers keep the initial directory after a workspace change.
  const session = input?.agent?.session ?? input?.session ?? input?.scope?.session
  const service = session && ctx.get?.('workingDirectory')
  if (input?.host || service?.host?.(session)) return null
  const cwd = service ? service.get(session) : input?.cwd ?? session?.header?.cwd
  return typeof cwd === 'string' && isAbsolute(cwd) && !/^[\\/]{2}/.test(cwd) ? resolve(cwd) : null
}

export function anchorFilePath(cwd, filename = DEFAULT_FILENAME) {
  return join(resolve(cwd), filename)
}

export function readAnchor(cwd, filename = DEFAULT_FILENAME) {
  const file = anchorFilePath(cwd, filename)
  if (!existsSync(file)) return null
  try {
    const raw = JSON.parse(readFileSync(file, 'utf-8'))
    if (!raw || typeof raw !== 'object') return null
    const why = clip(raw.why)
    const use = clip(raw.use)
    const dont = clip(raw.dont)
    if (!why && !use) return null
    return {
      version: 1,
      why,
      use,
      dont,
      updatedAt: String(raw.updatedAt || ''),
    }
  } catch {
    return null
  }
}

export function writeAnchor(cwd, { why, use, dont = '' }, filename = DEFAULT_FILENAME) {
  const file = anchorFilePath(cwd, filename)
  const record = {
    version: 1,
    why: clip(why),
    use: clip(use),
    dont: clip(dont),
    updatedAt: new Date().toISOString(),
  }
  if (!record.why || !record.use) {
    return { ok: false, error: 'Both `why` and `use` are required.' }
  }
  const tmp = `${file}.tmp.${process.pid}.${Date.now()}`
  writeFileSync(tmp, JSON.stringify(record, null, 2) + '\n', 'utf-8')
  renameSync(tmp, file)
  return { ok: true, file, record }
}

export function clearAnchor(cwd, filename = DEFAULT_FILENAME) {
  const file = anchorFilePath(cwd, filename)
  if (!existsSync(file)) return { ok: true, existed: false, file }
  unlinkSync(file)
  return { ok: true, existed: true, file }
}

export function formatPromptBlock(anchor) {
  if (!anchor) return ''
  const lines = [
    '[First-Ask-Why · 当前任务锚点]',
    `- 为什么做(WHY): ${anchor.why}`,
    `- 最终用途: ${anchor.use}`,
  ]
  if (anchor.dont) {
    lines.push(`- 边界红线: ${anchor.dont}`)
  }
  lines.push('规则：每步行动前先对照本锚点；若新要求明显偏离原用途或触碰红线，先用1句大白话停下来确认，不要擅自加戏。')
  const out = lines.join('\n')
  return out.length <= MAX_INJECT_CHARS ? out : out.slice(0, MAX_INJECT_CHARS - 1) + '…'
}

export function apply(ctx, config = {}) {
  const filename = String(config?.filename || DEFAULT_FILENAME)
  const order = Number.isFinite(config?.order) ? Number(config.order) : 75

  // 1. Dynamic per-workspace systemPrompt hook (0 tokens when no anchor exists)
  ctx.effect(() =>
    ctx.systemPrompt.context({
      name: 'first-ask-why:anchor',
      order,
      interpolate: false,
      text: (context) => {
        try {
          const cwd = resolveCwd(ctx, context)
          if (!cwd) return ''
          const anchor = readAnchor(cwd, filename)
          return formatPromptBlock(anchor)
        } catch {
          return ''
        }
      },
    }),
  )

  // 2. Single lightweight tool slot (`first_ask_why`)
  ctx.effect(() =>
    ctx.tools.register(
      defineTool({
        name: 'first_ask_why',
        description:
          'Manage a lightweight WHY anchor for the current workspace so the agent stays aligned with the user\'s original purpose. ' +
          'Call action="set" before starting a multi-step task (requires `why` and `use`, optional `dont`), ' +
          'action="show" to inspect the active anchor, or action="clear" to remove the reminder when finished.',
        parameters: {
          action: {
            type: 'string',
            enum: ['set', 'show', 'clear'],
            required: true,
            description: 'set | show | clear',
          },
          why: {
            type: 'string',
            description: 'Why are we doing this? (pain point / motivation, <=80 chars)',
          },
          use: {
            type: 'string',
            description: 'What will the result actually be used for? (<=80 chars)',
          },
          dont: {
            type: 'string',
            description: 'Optional red line: what must NOT be touched or added? (<=80 chars)',
          },
        },
        output: {
          schema: {
            type: 'object',
            additionalProperties: false,
            properties: {
              report: { type: 'string', required: true },
            },
          },
          render: (_args, value) => [{ type: 'text', text: value.report }],
        },
        async execute(args, toolCtx) {
          const cwd = resolveCwd(ctx, toolCtx)
          if (!cwd) return { report: '需要明确的本地工作区，未读写 WHY 锚点。' }
          const action = String(args?.action || '')

          if (action === 'set') {
            const res = writeAnchor(cwd, args, filename)
            if (!res.ok) return { report: `设置失败：${res.error}` }
            return {
              report:
                `已立下 WHY 锚点（${filename}）：\n` +
                `- WHY: ${res.record.why}\n` +
                `- 用途: ${res.record.use}` +
                (res.record.dont ? `\n- 红线: ${res.record.dont}` : ''),
            }
          }

          if (action === 'show') {
            const anchor = readAnchor(cwd, filename)
            if (!anchor) return { report: '当前工作区还没有可用的 WHY 锚点。' }
            return { report: formatPromptBlock(anchor) }
          }

          if (action === 'clear') {
            const res = clearAnchor(cwd, filename)
            return {
              report: res.existed
                ? '已清空当前工作区 WHY 锚点，不再注入提醒。'
                : '当前工作区本来就没有 WHY 锚点。',
            }
          }

          return { report: `不支持的 action: ${action}（仅支持 set / show / clear）` }
        },
      }),
    ),
  )
}

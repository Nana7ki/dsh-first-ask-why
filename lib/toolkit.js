/**
 * Safe defineTool helper for DeepSeek Harness (DSH) plugins.
 * Works across official runtime, symlinked local dev, and zero-dependency unit tests.
 */
let impl = (spec) => spec

try {
  const mod = await import('@deepseek-ai/dsh-tools')
  if (typeof mod?.defineTool === 'function') impl = mod.defineTool
} catch {
  // Fallback to plain tool spec object (accepted by DSH tools.register and mock tests)
}

export const defineTool = impl

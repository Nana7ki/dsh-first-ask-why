// Use the SDK supplied by the host. A standalone test has no DSH runtime.
export async function loadDefineTool(load = () => import('@deepseek-ai/dsh-tools')) {
  try {
    const sdk = await load()
    if (typeof sdk.defineTool === 'function') return sdk.defineTool
  } catch (error) {
    if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error
  }
  return spec => spec
}

export const defineTool = await loadDefineTool()

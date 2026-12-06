/**
 * 当前会话的跨运行时探测。目标宿主 >=0.2.2：sessions.list 快照只有 byId，
 * 主视图与页签都从注入的 uiSession.adapter.current 取 key。
 *
 * 两套顺序不要合成一套：
 * - resolveSeatConversationId：页签 body，prop → key。
 * - resolveFocusConversationId：跟主视图（唤醒/轮询），key，不含 prop。
 */

type SessionListShape = {
  byId?: unknown
}

/** uiSession.adapter.current 快照。 */
export type UiCurrentSnapshot = {
  key?: unknown
}

/** uiSession.adapter.current 的 binding source。 */
export type UiCurrentFeed = {
  subscribe(fn: () => void): () => void
  getSnapshot(): UiCurrentSnapshot
}

/** 只依赖 adapter.current；0.2.2+ 必须把 uiSession 写进 Cordis inject。 */
export type UiSessionLike = {
  adapter: {
    current: UiCurrentFeed
  }
}

/**
 * 安全读取 uiSession。
 * 未注入时 cordis 对属性访问会抛，这里返回 undefined 供旧宿主降级探测。
 */
export function getUiSession(ctx: unknown): UiSessionLike | undefined {
  try {
    return (ctx as { uiSession?: UiSessionLike }).uiSession
  } catch {
    return undefined
  }
}

export type SeatIdInputs = {
  sessionList: unknown
  uiCurrent?: unknown
  propSessionId?: unknown
}

export type FocusIdInputs = {
  sessionList: unknown
  uiCurrent?: unknown
}

function nonEmptyId(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

/** byId 存在时校验；缺失时信任来源。兼容 Map 与普通对象。 */
function idKnown(byId: unknown, id: string): boolean {
  if (!byId || typeof byId !== 'object') return true
  if (typeof (byId as { has?: unknown }).has === 'function') {
    return (byId as Map<string, unknown>).has(id)
  }
  return Object.hasOwn(byId as Record<string, unknown>, id)
}

function takeId(byId: unknown, value: unknown): string | undefined {
  return nonEmptyId(value) && idKnown(byId, value) ? value : undefined
}

function listById(sessionList: unknown): unknown {
  if (!sessionList || typeof sessionList !== 'object') return undefined
  return (sessionList as SessionListShape).byId
}

function uiKey(uiCurrent: unknown): unknown {
  return (uiCurrent as UiCurrentSnapshot | undefined)?.key
}

/** 页签 body：组件 sessionId → uiSession.key。 */
export function resolveSeatConversationId(inputs: SeatIdInputs): string | undefined {
  const byId = listById(inputs.sessionList)
  return takeId(byId, inputs.propSessionId)
    ?? takeId(byId, uiKey(inputs.uiCurrent))
}

/** 跟主视图：uiSession.key。不含页签 prop。 */
export function resolveFocusConversationId(inputs: FocusIdInputs): string | undefined {
  return takeId(listById(inputs.sessionList), uiKey(inputs.uiCurrent))
}

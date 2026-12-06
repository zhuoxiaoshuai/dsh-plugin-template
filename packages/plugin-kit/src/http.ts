import { useLayoutEffect, useMemo } from 'react'
import { createRequestScope, createLatestRequestLane } from './http/request-scope.ts'
export { createRequestScope, createLatestRequestLane } from './http/request-scope.ts'
export type { RequestScope, RequestTicket, LatestRequestLane } from './http/request-scope.ts'

export class TransportError extends Error {
  readonly name = 'TransportError'
  constructor(message: string, public readonly code: 'cancelled' | 'timeout' | 'network' | 'http' | 'invalid-response', public readonly dispatched: boolean, public readonly status?: number, public readonly detail?: unknown) { super(message) }
}
export interface JsonRequestOptions<T> {
  method?: string; body?: unknown; signal?: AbortSignal; timeoutMs?: number
  validate: (value: unknown) => value is T
  fetch?: typeof globalThis.fetch
}
/** No automatic retry. dispatched describes transport only, never business outcome. */
export async function requestJson<T>(url: string, options: JsonRequestOptions<T>): Promise<T> {
  if (options.signal?.aborted) throw new TransportError('请求尚未派发，已取消。', 'cancelled', false)
  const controller = new AbortController()
  let timedOut = false
  const abort = () => controller.abort(options.signal?.reason)
  options.signal?.addEventListener('abort', abort, { once: true })
  const timeout = options.timeoutMs ?? 30000
  if (!Number.isFinite(timeout) || timeout <= 0) { options.signal?.removeEventListener('abort', abort); throw new RangeError('timeoutMs must be positive') }
  const timer = setTimeout(() => { timedOut = true; controller.abort() }, timeout)
  let dispatched = false
  try {
    let response: Response
    try {
      const body = options.body === undefined ? undefined : JSON.stringify(options.body)
      dispatched = true
      response = await (options.fetch ?? globalThis.fetch)(url, {
        method: options.method ?? (options.body === undefined ? 'GET' : 'POST'), signal: controller.signal,
        credentials: 'same-origin', cache: 'no-store',
        headers: options.body === undefined ? undefined : { 'Content-Type': 'application/json' },
        body,
      })
    } catch (error) {
      throw new TransportError(dispatched ? '未收到可信回执；请核验业务结果。' : '请求未能派发。', timedOut ? 'timeout' : controller.signal.aborted ? 'cancelled' : 'network', dispatched, undefined, error)
    }
    let value: unknown
    try { value = await response.json() }
    catch (error) { throw new TransportError('响应不完整或不是 JSON；请核验业务结果。', timedOut ? 'timeout' : controller.signal.aborted ? 'cancelled' : 'invalid-response', true, response.status, error) }
    if (!response.ok) throw new TransportError(`请求被拒绝（${response.status}）。`, 'http', true, response.status, value)
    if (controller.signal.aborted) throw new TransportError('未收到及时可信的回执；请核验业务结果。', timedOut ? 'timeout' : 'cancelled', true, response.status)
    if (!options.validate(value)) throw new TransportError('响应结构不符合约定。', 'invalid-response', true, response.status)
    return value
  } finally { clearTimeout(timer); options.signal?.removeEventListener('abort', abort) }
}

export interface PageRequestScope {
  run<T>(task: (signal: AbortSignal) => Promise<T>, accept: (value: T) => void): Promise<boolean>
  dispose(): void
}
/** Only the latest request in this page occurrence may publish. */
export function createPageRequestScope(): PageRequestScope {
  const scope = createRequestScope('page'), lane = createLatestRequestLane(scope)
  return { run: lane.run, dispose() { lane.dispose(); scope.dispose() } }
}
export function usePageRequestScope(identity: string): PageRequestScope {
  const holder = useMemo(() => ({ current: createPageRequestScope() }), [identity])
  useLayoutEffect(() => {
    holder.current = createPageRequestScope()
    return () => holder.current.dispose()
  }, [holder])
  return useMemo(() => ({ run: <T,>(task: (signal: AbortSignal) => Promise<T>, accept: (value: T) => void) => holder.current.run(task, accept), dispose: () => holder.current.dispose() }), [holder])
}

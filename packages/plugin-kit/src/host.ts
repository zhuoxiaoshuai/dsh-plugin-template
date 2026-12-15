import type { IncomingMessage, ServerResponse } from 'node:http'
import { randomUUID } from 'node:crypto'
export { pluginVersion } from './plugin-version.ts'
export * from './workset.ts'

export class RouteError extends Error {
  constructor(public readonly status: number, public readonly code: string, message: string) { super(message) }
}
export type RouteAuth = 'anonymous' | 'required' | 'deny'
export type PeerAdmission = { peer: unknown } | { rejection: 401 | 403 | 503 }
export interface JsonRouteContext {
  connection: { admit(req: IncomingMessage): PeerAdmission }
  webServer: { register(route: { kind: 'exact'; path: string; auth?: RouteAuth; handler(req: IncomingMessage, res: ServerResponse, peer?: unknown): void }): () => void | Promise<void> }
  effect(body: () => (() => void | Promise<void>), label: string): unknown
}
interface RouteBase<T> {
  path: string; methods?: readonly string[]; maxBodyBytes?: number; bodyTimeoutMs?: number; maxResponseBytes?: number; auth?: RouteAuth
  validate: (body: unknown) => body is T
  onError?: (error: unknown, requestId: string) => void
}
export interface JsonRouteOptions<T> extends RouteBase<T> {
  authorize: (req: IncomingMessage, url: URL) => boolean | Promise<boolean>
  handle: (input: { body: T; req: IncomingMessage; url: URL; requestId: string; peer?: unknown }) => unknown | Promise<unknown>
}
export interface AuthorizedJsonRouteOptions<T, A> extends RouteBase<T> {
  authorize: (input: { body: T; req: IncomingMessage; url: URL; requestId: string; peer?: unknown }) => A | false | Promise<A | false>
  handle: (input: { body: T; authorized: A; req: IncomingMessage; url: URL; requestId: string; peer?: unknown }) => unknown | Promise<unknown>
}
function positive(value: number, name: string) {
  if (!Number.isSafeInteger(value) || value < 1) throw new RangeError(name + ' must be positive')
  return value
}
function readBody(req: IncomingMessage, limit: number, timeout: number): Promise<Buffer[]> {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks: Buffer[] = []
    const cleanup = () => { clearTimeout(timer); req.off('data', data); req.off('end', end); req.off('error', error); req.off('aborted', aborted) }
    const error = (cause: Error) => { cleanup(); reject(cause) }
    const aborted = () => error(new RouteError(400, 'incomplete-body', '请求未完整接收。'))
    const end = () => { cleanup(); resolve(chunks) }
    const data = (chunk: Buffer) => {
      const bytes = Buffer.from(chunk); size += bytes.length
      if (size > limit) { error(new RouteError(413, 'body-too-large', '请求过大。')); req.resume(); return }
      chunks.push(bytes)
    }
    const timer = setTimeout(() => { error(new RouteError(408, 'body-timeout', '读取请求超时。')); req.resume() }, timeout)
    req.on('data', data); req.once('end', end); req.once('error', error); req.once('aborted', aborted)
  })
}
function routeHandler<T, A>(ctx: Pick<JsonRouteContext, 'connection'>, options: RouteBase<T>, authorize: AuthorizedJsonRouteOptions<T, A>['authorize'], handle: AuthorizedJsonRouteOptions<T, A>['handle'], early?: JsonRouteOptions<T>['authorize']) {
  const limit = positive(options.maxBodyBytes ?? 1024 * 1024, 'maxBodyBytes')
  const timeout = positive(options.bodyTimeoutMs ?? 30000, 'bodyTimeoutMs')
  const responseLimit = options.maxResponseBytes === undefined ? undefined : positive(options.maxResponseBytes, 'maxResponseBytes')
  return async (req: IncomingMessage, res: ServerResponse, peer?: unknown): Promise<void> => {
    const requestId = randomUUID()
    const send = (status: number, encoded: string) => {
      if (res.destroyed || res.writableEnded) return
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }); res.end(encoded)
    }
    try {
      const admission = ctx.connection.admit(req)
      if ('rejection' in admission) throw new RouteError(admission.rejection, 'authentication', '需要通过 DSH 认证访问。')
      const caller = peer ?? admission.peer
      if (!(options.methods ?? ['GET', 'POST']).includes(req.method ?? '')) throw new RouteError(405, 'method', '不支持此方法。')
      const url = new URL(req.url ?? '', 'http://localhost')
      // Preserve early authorization for the old API; new routes authorize validated resources.
      if (early && !await early(req, url)) throw new RouteError(403, 'authorization', '无权访问此资源。')
      const chunks = await readBody(req, limit, timeout)
      let body: unknown
      try { body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {} }
      catch { throw new RouteError(400, 'invalid-json', '请求不是有效 JSON。') }
      if (!options.validate(body)) throw new RouteError(400, 'invalid-input', '请求结构无效。')
      const authorized = await authorize({ body, req, url, requestId, peer: caller })
      if (authorized === false || authorized === undefined || authorized === null) throw new RouteError(403, 'authorization', '无权访问此资源。')
      const encoded = JSON.stringify(await handle({ body, authorized, req, url, requestId, peer: caller }))
      if (encoded === undefined) throw new Error('Handler must return a JSON value')
      if (responseLimit && Buffer.byteLength(encoded) > responseLimit) throw new RouteError(500, 'response-too-large', '响应过大。')
      send(200, encoded)
    } catch (error) {
      if (!(error instanceof RouteError)) { try { options.onError?.(error, requestId) } catch { /* diagnostic only */ } }
      send(error instanceof RouteError ? error.status : 500, JSON.stringify({ error: { code: error instanceof RouteError ? error.code : 'internal', message: error instanceof RouteError ? error.message : '服务暂时不可用。', requestId } }))
    }
  }
}
export function jsonRouteHandler<T>(ctx: Pick<JsonRouteContext, 'connection'>, options: JsonRouteOptions<T>) {
  return routeHandler(ctx, options, () => true, options.handle, options.authorize)
}
export function authorizedJsonRouteHandler<T, A>(ctx: Pick<JsonRouteContext, 'connection'>, options: AuthorizedJsonRouteOptions<T, A>) {
  return routeHandler(ctx, options, options.authorize, options.handle)
}
function register(ctx: JsonRouteContext, path: string, handler: ReturnType<typeof jsonRouteHandler>, auth: RouteAuth = 'required') {
  ctx.effect(() => ctx.webServer.register({ kind: 'exact', path, auth, handler: (req, res, peer) => { void handler(req, res, peer) } }), 'plugin route: ' + path)
}
export function registerJsonRoute<T>(rawContext: unknown, options: JsonRouteOptions<T>): void {
  register(rawContext as JsonRouteContext, options.path, jsonRouteHandler(rawContext as JsonRouteContext, options), options.auth)
}
export function registerAuthorizedJsonRoute<T, A>(rawContext: unknown, options: AuthorizedJsonRouteOptions<T, A>): void {
  register(rawContext as JsonRouteContext, options.path, authorizedJsonRouteHandler(rawContext as JsonRouteContext, options), options.auth)
}

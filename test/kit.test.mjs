import test from 'node:test'
import assert from 'node:assert/strict'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { registerSidebarPage, cleanupStack } from '../packages/plugin-kit/lib/client.js'
import { createSidebarFixture } from '../packages/plugin-kit/lib/testing.js'
import { requestJson, TransportError, createPageRequestScope } from '../packages/plugin-kit/lib/http.js'
import { jsonRouteHandler, registerJsonRoute, pluginVersion, registerWorksetDeclaration, effectWorksetDeclaration } from '../packages/plugin-kit/lib/host.js'
import { createPluginBuildConfig } from '../packages/plugin-kit/lib/build.js'
import { createServer, request } from 'node:http'

const definition = { pluginId: 'test-page', tabId: 'test-page', label: 'Test', description: 'Guide', icon: () => h('i'), page: props => h('div', {}, `${props.conversationId}|${props.tabId}|${String(props.visible)}|${props.navigation?.revision}`) }
test('page registration, hook boundary, context and idempotent cleanup', () => {
  for (const objectDisposer of [false, true]) {
    const fixture = createSidebarFixture({ objectDisposer }); registerSidebarPage(fixture.context, definition)
    assert.equal(fixture.tabs.get('test-page').kind, 'test-page'); assert.equal(fixture.tabs.get('test-page').guide.length, 1)
    let calls = 0
    const signal = new AbortController().signal
    const body = fixture.registrations.get('sidebar.right.pane.tab:test-page').render({ sessionId: 'session-b', useTabInfo: () => { calls++; return { tab: { id: 'tab-1', signal, visible: false, navigation: { revision: 3 } } } } })
    assert.equal(calls, 0, 'slot callbacks must not invoke hooks')
    assert.match(renderToStaticMarkup(body), /session-b\|tab-1\|false\|3/); assert.equal(calls, 1)
    fixture.dispose(); fixture.dispose(); assert.equal(fixture.tabs.size, 0); assert.equal(fixture.registrations.size, 0)
  }
})
test('partial registration failure cleans earlier registrations', () => {
  const fixture = createSidebarFixture({ failSlot: 'conversation.input.left' })
  assert.throws(() => registerSidebarPage(fixture.context, definition), /Unavailable/)
  assert.equal(fixture.tabs.size, 0); assert.equal(fixture.registrations.size, 0)
})
test('cleanup attempts all resources and reports independent failures', async () => {
  const errors = [], values = [], stack = cleanupStack(e => errors.push(e))
  stack.add(() => values.push('first')); stack.add(() => { throw Error('second') }); stack.add(async () => { throw Error('third') })
  stack.dispose(); stack.dispose(); await Promise.resolve(); assert.deepEqual(values, ['first']); assert.equal(errors.length, 2)
})
test('page scope rejects stale responses and late results after disposal', async () => {
  const scope = createPageRequestScope(), accepted = []
  let finish
  const first = scope.run(() => new Promise(resolve => { finish = resolve }), value => accepted.push(value))
  await scope.run(async () => 'new', value => accepted.push(value)); finish('old'); assert.equal(await first, false)
  assert.deepEqual(accepted, ['new']); scope.dispose(); assert.equal(await scope.run(async () => 'late', value => accepted.push(value)), false)
})
test('transport validates, never retries and distinguishes pre-dispatch cancellation', async () => {
  const controller = new AbortController(); controller.abort(); let calls = 0
  const fetch = async () => { calls++; throw Error('offline') }, validate = value => typeof value?.ok === 'boolean'
  await assert.rejects(requestJson('/test', { fetch, validate, signal: controller.signal }), e => e instanceof TransportError && e.code === 'cancelled' && !e.dispatched)
  assert.equal(calls, 0)
  await assert.rejects(requestJson('/test', { fetch, validate }), e => e.dispatched && e.code === 'network'); assert.equal(calls, 1)
  await assert.rejects(requestJson('/test', { validate, fetch: async () => new Response('broken') }), e => e.code === 'invalid-response')
  await assert.rejects(requestJson('/test', { validate, fetch: async () => Response.json({ bad: true }) }), e => e.code === 'invalid-response')
  assert.deepEqual(await requestJson('/test', { validate, fetch: async () => Response.json({ ok: true }) }), { ok: true })
})
test('transport timeout covers a response without a receipt', async () => {
  await assert.rejects(requestJson('/test', { timeoutMs: 10, validate: () => true, fetch: async (_url, { signal }) => new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(Error('aborted')))) }), e => e.code === 'timeout' && e.dispatched)
})
test('transport rejects ignored abort and reports serialization before dispatch', async () => {
  await assert.rejects(requestJson('/test', { timeoutMs: 5, validate: () => true, fetch: async () => { await new Promise(resolve => setTimeout(resolve, 15)); return Response.json({ ok: true }) } }), e => e.code === 'timeout')
  const cyclic = {}; cyclic.self = cyclic
  let calls = 0
  await assert.rejects(requestJson('/test', { body: cyclic, validate: () => true, fetch: async () => { calls++; return Response.json({}) } }), e => !e.dispatched)
  assert.equal(calls, 0)
})
test('host route authentication, authorization, limits and sanitised errors', async () => {
  let admissions = 0
  const handler = jsonRouteHandler({ connection: { admit: req => { admissions++; return req.headers.authorization ? { peer: { id: 'test' } } : { rejection: 401 } } } }, {
    path: '/test', methods: ['POST'], maxBodyBytes: 32,
    authorize: (_req, url) => url.searchParams.get('owner') === 'allowed',
    validate: body => typeof body?.name === 'string',
    handle: ({ body, peer }) => { if (!peer) throw Error('missing peer'); if (body.name === 'secret') throw Error('password=SECRET'); return { name: body.name } },
  })
  const server = createServer((req, res) => { void handler(req, res) })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const url = `http://127.0.0.1:${server.address().port}/test?owner=allowed`
  try {
    assert.equal((await fetch(url, { method: 'POST' })).status, 401)
    const headers = { authorization: 'test' }
    assert.equal((await fetch(url, { headers })).status, 405)
    assert.equal((await fetch(url.replace('allowed', 'other'), { headers, method: 'POST' })).status, 403)
    const streamed = await new Promise((resolve, reject) => {
      const pending = request(url, { method: 'POST', headers }, response => {
        response.resume(); response.on('end', () => { pending.destroy(); resolve(response.statusCode) })
      })
      pending.on('error', reject); pending.write('x'.repeat(64))
    })
    assert.equal(streamed, 413, 'oversized chunked request receives a response before its body ends')
    assert.equal((await fetch(url, { headers, method: 'POST', body: 'broken' })).status, 400)
    assert.equal((await fetch(url, { headers, method: 'POST', body: '{}' })).status, 400)
    assert.equal((await fetch(url, { headers, method: 'POST', body: JSON.stringify({ name: 'x'.repeat(40) }) })).status, 413)
    const failure = await fetch(url, { headers, method: 'POST', body: JSON.stringify({ name: 'secret' }) }); assert.equal(failure.status, 500); assert.doesNotMatch(await failure.text(), /SECRET/)
    const success = await fetch(url, { headers, method: 'POST', body: JSON.stringify({ name: 'ok' }) }); assert.equal(success.status, 200); assert.deepEqual(await success.json(), { name: 'ok' })
    assert.ok(admissions >= 8, 'every request runs through admit')
  } finally { await new Promise(resolve => server.close(resolve)) }
})
test('registerJsonRoute defaults to required auth and forwards the explicit policy', () => {
  const routes = [], ctx = { connection: { admit: () => ({ peer: { id: 'p' } }) }, webServer: { register: route => { routes.push(route); return () => {} } }, effect: body => body() }
  registerJsonRoute(ctx, { path: '/required', validate: () => true, authorize: () => true, handle: () => ({ ok: true }) })
  registerJsonRoute(ctx, { path: '/anonymous', auth: 'anonymous', validate: () => true, authorize: () => true, handle: () => ({ ok: true }) })
  assert.deepEqual(routes.map(route => [route.path, route.auth]), [['/required', 'required'], ['/anonymous', 'anonymous']])
  assert.equal(typeof routes[0].handler, 'function')
})
test('pluginVersion falls back to dev until a consumer build injects package.json', () => {
  assert.equal(pluginVersion(), 'dev')
})
test('createPluginBuildConfig injects package.json version into host and client defines', () => {
  const configs = createPluginBuildConfig({
    name: 'example', version: '1.2.3', type: 'module',
    pluginKit: { pluginId: 'example', kind: 'custom', checks: 'baseline' },
    dsh: { client: { inject: [] } },
  })
  assert.equal(configs.length, 2)
  assert.equal(configs[0].define.__PLUGIN_VERSION__, JSON.stringify('1.2.3'))
  assert.equal(configs[1].define.__PLUGIN_VERSION__, JSON.stringify('1.2.3'))
})

test('workset seam attaches when the service arrives late', () => {
  const registered = []
  const listeners = new Map()
  let service
  const ctx = { reflect: { get: name => name === 'worksetEntries' ? service : undefined }, on: (name, listener) => { listeners.set(name, listener); return () => listeners.delete(name) } }
  const declaration = { plugin: 'demo', group: '工具', tools: ['demo_run'], instanceArg: 'connectionId', instances: () => [{ id: 'c1', label: '主库' }] }
  const dispose = registerWorksetDeclaration(ctx, declaration)
  assert.deepEqual(registered, [], 'nothing is registered before the service exists')
  service = { register: value => { registered.push(value); return () => registered.splice(registered.indexOf(value), 1) } }
  listeners.get('internal/service')('worksetEntries', service)
  listeners.get('internal/service')('worksetEntries', service)
  assert.deepEqual(registered, [declaration], 'the late service takes the declaration and is not registered twice')
  dispose()
  assert.equal(listeners.size, 0)
})
test('workset seam follows a replaced service and unregisters on removal', () => {
  const registered = []
  const listeners = new Map()
  const service = { register: value => { registered.push(value); return () => registered.splice(registered.indexOf(value), 1) } }
  const ctx = { reflect: { get: name => name === 'worksetEntries' ? service : undefined }, on: (name, listener) => { listeners.set(name, listener); return () => listeners.delete(name) } }
  const declaration = { plugin: 'demo', group: '工具', tools: ['demo_run'] }
  const dispose = registerWorksetDeclaration(ctx, declaration)
  assert.deepEqual(registered, [declaration])
  const replacement = { register: value => { registered.push(value); return () => registered.splice(registered.indexOf(value), 1) } }
  listeners.get('internal/service')('worksetEntries', replacement)
  assert.deepEqual(registered, [declaration], 'the replaced service takes over the only registration')
  listeners.get('internal/service')('worksetEntries', undefined)
  assert.deepEqual(registered, [], 'a removed service drops the registration')
  dispose()
})
test('workset seam does not revive after disposal', () => {
  const registered = []
  let listener
  const service = { register: value => { registered.push(value); return () => registered.splice(registered.indexOf(value), 1) } }
  const ctx = { reflect: { get: name => name === 'worksetEntries' ? service : undefined }, on: (_name, fn) => { listener = fn; return () => { listener = undefined } } }
  const dispose = registerWorksetDeclaration(ctx, { plugin: 'demo', group: '工具', tools: ['demo_run'] })
  const broadcast = listener
  dispose()
  assert.deepEqual(registered, [], 'disposal releases the registration')
  assert.equal(listener, undefined, 'disposal stops listening for service changes')
  broadcast('worksetEntries', service)
  assert.deepEqual(registered, [], 'a late broadcast cannot revive a disposed plugin')
})
test('workset seam tolerates hosts without effect and without the service', () => {
  let disposed = false
  const stop = effectWorksetDeclaration({ effect: body => { body(); return () => { disposed = true } } }, { plugin: 'demo', group: '工具', tools: ['demo_run'] }, 'demo')
  stop()
  assert.equal(disposed, true)
  assert.equal(typeof registerWorksetDeclaration({}, { plugin: 'demo', group: '工具', tools: ['demo_run'] }), 'function')
})

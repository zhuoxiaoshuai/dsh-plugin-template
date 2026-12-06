import test from 'node:test'
import assert from 'node:assert/strict'
import { createElement as h } from 'react'
import { registerSidebarPage } from '../packages/plugin-kit/lib/client.js'
import { createSidebarFixture } from '../packages/plugin-kit/lib/testing.js'
import { createRequestScope, createLatestRequestLane } from '../packages/plugin-kit/lib/http.js'
import { authorizedJsonRouteHandler } from '../packages/plugin-kit/lib/host.js'
import { Readable } from 'node:stream'
import { checkPatch } from '../packages/plugin-kit/lib/build/check.js'
import { checkResources } from '../packages/plugin-kit/lib/build.js'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

test('two native pages have separate entry IDs and clean up independently', () => {
  const f = createSidebarFixture()
  for (const tabId of ['one', 'two']) registerSidebarPage(f.context, { pluginId: 'multi', tabId, label: tabId, description: tabId, icon: () => h('i'), page: () => h('div') })
  assert.equal(f.tabs.size, 2)
  assert.ok(f.registrations.has('conversation.input.left:multi:one:entry'))
  assert.ok(f.registrations.has('conversation.input.left:multi:two:entry'))
  f.dispose(); assert.equal(f.registrations.size, 0)
})
test('parallel reads, independent latest lanes and ignored abort all obey identity', async () => {
  const scope = createRequestScope('a'), accepted = [], first = scope.begin(), second = scope.begin()
  assert.ok(scope.isCurrent(first)); assert.ok(scope.isCurrent(second))
  scope.cancel(first); assert.ok(first.signal.aborted); assert.ok(scope.isCurrent(second))
  const a = createLatestRequestLane(scope), b = createLatestRequestLane(scope)
  let resolveOld, rejectOld
  const old = a.run(() => new Promise(resolve => { resolveOld = resolve }), v => accepted.push(v))
  await b.run(async () => 'b', v => accepted.push(v)); await a.run(async () => 'a', v => accepted.push(v))
  resolveOld('stale'); assert.equal(await old, false)
  const failed = a.run(() => new Promise((_resolve, reject) => { rejectOld = reject }), () => assert.fail())
  scope.invalidate('b'); rejectOld(Error('old error')); assert.equal(await failed, false)
  assert.ok(second.signal.aborted); assert.deepEqual(accepted, ['b', 'a'])
  scope.finish(second); a.dispose(); b.dispose(); scope.dispose()
  assert.ok(scope.begin().signal.aborted)
})
async function invoke(handler, chunks, options = {}) {
  const req = options.req ?? Readable.from(chunks.map(s => Buffer.from(s)))
  Object.assign(req, { method: options.method ?? 'POST', url: '/route', headers: {} })
  let status, encoded
  const res = { destroyed: false, writableEnded: false, writeHead(s) { status = s }, end(s) { encoded = s; this.writableEnded = true } }
  await handler(req, res)
  return { status, body: JSON.parse(encoded) }
}
test('validated input is authorized and the exact authorization context reaches handler', async () => {
  const events = [], owner = { id: 'owned' }
  const handler = authorizedJsonRouteHandler({ connection: { admit: () => ({ peer: owner }) } }, {
    path: '/route', validate: body => { events.push('validate'); return typeof body.resource === 'string' },
    authorize: ({ body }) => { events.push('authorize'); return body.resource === 'owned' ? owner : false },
    handle: ({ authorized }) => { events.push('handle'); assert.equal(authorized, owner); return { effect: 'committed', executionId: 'business-1' } },
  })
  assert.equal((await invoke(handler, ['{}'])).status, 400); assert.deepEqual(events, ['validate']); events.length = 0
  assert.equal((await invoke(handler, ['{"resource":"other"}'])).status, 403); assert.deepEqual(events, ['validate', 'authorize']); events.length = 0
  assert.deepEqual((await invoke(handler, ['{"resource":"owned"}'])).body, { effect: 'committed', executionId: 'business-1' }); assert.deepEqual(events, ['validate', 'authorize', 'handle'])
})
test('body timeout, size and response size stop processing without leaking internals', async () => {
  const base = { path: '/', validate: () => true, authorize: () => ({}), handle: () => ({ secret: 'x'.repeat(100) }) }
  const context = { connection: { admit: () => ({ peer: { id: 'owned' } }) } }
  assert.equal((await invoke(authorizedJsonRouteHandler(context, { ...base, maxBodyBytes: 2 }), ['xxx'])).status, 413)
  const req = new Readable({ read() {} })
  const timeout = await invoke(authorizedJsonRouteHandler(context, { ...base, bodyTimeoutMs: 10 }), [], { req }); req.destroy()
  assert.equal(timeout.status, 408)
  const reply = await invoke(authorizedJsonRouteHandler(context, { ...base, maxResponseBytes: 8 }), ['{}'])
  assert.equal(reply.status, 500); assert.equal(reply.body.error.code, 'response-too-large'); assert.ok(!JSON.stringify(reply).includes('secret'))
})
test('safe YAML accepts quoting and never evaluates custom tags; rejects duplicate keys', () => {
  const pkg = { name: 'quoted', pluginKit: { pluginId: 'quoted' } }
  checkPatch('- insert:\n    - id: "quoted"\n      name: \'quoted\'\n      config: !!js process.exit(99)\n', pkg)
  assert.throws(() => checkPatch('- insert:\n    - id: quoted\n      name: quoted\n      name: wrong\n', pkg), /Invalid patch/)
})
test('directory resources detect an omitted referenced file, then pass when included', async () => {
  const root = resolve('artifacts/resource-test-' + Date.now()); await mkdir(root + '/skills/demo/references', { recursive: true })
  await writeFile(root + '/skills/demo/SKILL.md', 'See references/rules.md')
  await writeFile(root + '/skills/demo/references/rules.md', 'Rules')
  const pkg = { name: 'resource-test', version: '1.0.0', files: ['skills/demo/SKILL.md'] }
  await writeFile(root + '/package.json', JSON.stringify(pkg))
  await assert.rejects(checkResources(root, [{ path: 'skills', kind: 'directory' }]), /omitted/)
  pkg.files = ['skills']; await writeFile(root + '/package.json', JSON.stringify(pkg))
  assert.equal((await checkResources(root, ['skills'])).length, 2)
  await assert.rejects(checkResources(root, ['../outside']), /outside/)
})

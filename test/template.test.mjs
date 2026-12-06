import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { createSidebarFixture } from '../packages/plugin-kit/lib/testing.js'
import { renderToStaticMarkup } from 'react-dom/server'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

function read(relativePath) {
  return readFileSync(join(root, relativePath), 'utf8')
}

test('plugin id, tab id, and package name stay aligned', async () => {
  const identity = await import('../src/identity.ts')
  const host = await import('../src/index.ts')
  const pkg = JSON.parse(read('package.json'))
  const patch = read('cordis.patch.yml')
  const client = read('src/client/index.ts')

  assert.equal(identity.TAB_ID, identity.TAB_KIND)
  assert.equal(host.name, identity.PLUGIN_ID)
  assert.match(client, /export const name = PLUGIN_ID/)
  assert.match(patch, new RegExp(`id:\\s*${identity.PLUGIN_ID}\\b`))
  assert.match(patch, new RegExp(`name:\\s*${pkg.name}\\b`))
  assert.equal(pkg.peerDependencies.react !== undefined, true)
  assert.equal(pkg.dependencies, undefined)
  assert.equal('cordis' in (pkg.dependencies ?? {}), false)
  assert.equal(Object.keys(pkg.peerDependencies).includes('cordis'), false)
})

test('blank page is the tab body', async () => {
  const page = await import('../src/client/page.ts')
  const client = await import('../src/client/index.ts')
  const fixture = createSidebarFixture()
  client.apply(fixture.context)

  assert.equal(typeof page.BlankPage, 'function')
  assert.deepEqual(client.inject, ['slots', 'sessions', 'uiSession', 'sidebarRightTabs', 'sidebarRight'])
  assert.ok(fixture.registrations.has('conversation.input.left:plugin-template:plugin-template:entry'))
  assert.equal(fixture.tabs.get('plugin-template').guide.length, 1)
  const render = fixture.registrations.get('sidebar.right.pane.tab:plugin-template').render
  let hookCalls = 0
  const element = render({ sessionId: 'session-b', useTabInfo: () => { hookCalls++; return { tab: { id: 'tab', signal: new AbortController().signal } } } })
  assert.equal(hookCalls, 0)
  assert.match(renderToStaticMarkup(element), /空白页 session-b/)
  assert.equal(hookCalls, 1)
  fixture.dispose(); assert.equal(fixture.tabs.size, 0)
})

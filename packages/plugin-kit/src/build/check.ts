import { createRequire } from 'node:module'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import vm from 'node:vm'
import { parseDocument } from 'yaml'
import { createSidebarFixture, createHostFixture } from '../testing.ts'
import { nodeModules, reactModules, type PackageManifest } from '../build.ts'
import { checkResources } from './resources.ts'
import { SOURCE_CLIENT_PACKAGE_SET } from './client-packages.ts'
export interface CheckedPlugin { pkg: PackageManifest; host?: Record<string, any>; client?: Record<string, any>; source?: string; pageDefinitions?: Map<string, Record<string, unknown>> }
/** deepseek-harness source snapshot that owns this client package list. */
export const BASELINE_DSH_VERSION = '0.2.3-alpha.4'
/** Client package rows declared by source commit da0d984253; dsh.client.inject may only name these. */
export const BASELINE_CLIENT_PACKAGES = SOURCE_CLIENT_PACKAGE_SET
export function checkClientInject(pkg: PackageManifest): void {
  const client = pkg.dsh?.client
  if (!client) return
  const inject = client.inject ?? []
  if (!Array.isArray(inject)) throw new Error('dsh.client.inject must be an array')
  for (const name of inject) if (typeof name !== 'string' || !BASELINE_CLIENT_PACKAGES.has(name)) throw new Error('Unknown client package in dsh.client.inject: ' + name)
  const external = client.external ?? []
  if (!Array.isArray(external)) throw new Error('dsh.client.external must be an array')
  const seen = new Set<string>()
  for (const request of external) {
    if (typeof request !== 'string' || !request || /^(?:\.{1,2}[\\/]|[\\/]|[A-Za-z][A-Za-z0-9+.-]*:)/.test(request)) throw new Error('dsh.client.external must list package requests: ' + request)
    if (request === pkg.name || request.startsWith(pkg.name + '/')) throw new Error('dsh.client.external must not request its own package: ' + request)
    if (seen.has(request)) throw new Error('Duplicate dsh.client.external request: ' + request)
    seen.add(request)
  }
}
function coversFile(files: string[], target: string): boolean {
  return files.some(entry => {
    const pattern = entry.replaceAll('\\', '/').replace(/\/+$/, '')
    return pattern === target || target.startsWith(pattern + '/') || pattern.endsWith('/**') && target.startsWith(pattern.slice(0, -3))
  })
}
/** Package contract of DSH 0.2.3-alpha.4: manifest version, optional host range, typed exports, packed files. */
export function checkPackageManifest(pkg: PackageManifest): void {
  if (pkg.dsh?.manifestVersion !== 1) throw new Error('dsh.manifestVersion must be 1')
  // engines.dsh 是可选的版本门禁声明；宿主不做安装期门禁，声明了才校验区间。
  const dsh = pkg.engines?.dsh
  if (dsh !== undefined && (typeof dsh !== 'string' || !/>=\s*0\.2\.[0-9]/.test(dsh) || !/<\s*0\.3\.0/.test(dsh))) throw new Error('engines.dsh, when declared, must admit 0.2.x and exclude 0.3.x: ' + dsh)
  const entry = pkg.exports?.['.']
  if (!entry || typeof entry !== 'object' || !entry.types || !entry.default) throw new Error('exports["."] must declare both types and default')
  if (!entry.types.startsWith('./lib/types/') || !entry.default.startsWith('./lib/')) throw new Error('Host exports must point inside lib: ' + JSON.stringify(entry))
  if (pkg.main !== entry.default.slice(2) || pkg.types !== entry.types.slice(2)) throw new Error('main/types must mirror exports["."]')
  const files = pkg.files ?? []
  if (!coversFile(files, entry.default.slice(2))) throw new Error('files omits host bundle: ' + entry.default)
  if (pkg.dsh.client) {
    if (pkg.dsh.client.platform !== 'web') throw new Error('dsh.client.platform must be web')
    const client = pkg.exports?.['./client']
    if (!client || typeof client !== 'object' || client.types !== './lib/types/client/index.d.ts' || client.default !== './lib/client.js') throw new Error('exports["./client"] must declare typed lib targets')
    if (!coversFile(files, 'lib/client.js') || !coversFile(files, 'lib/client.js.map')) throw new Error('files omits client bundle')
  }
  for (const resource of pkg.pluginKit?.resources ?? []) {
    const path = typeof resource === 'string' ? resource : resource.path
    if (!coversFile(files, path)) throw new Error('files omits declared resource: ' + path)
  }
}
export function checkPatch(source: string, pkg: PackageManifest) {
  const doc = parseDocument(source, { schema: 'core', customTags: [], uniqueKeys: true })
  if (doc.errors.length) throw new Error('Invalid patch YAML: ' + doc.errors[0].message)
  // Unknown tagged values remain data. No tag handler or patch code is evaluated.
  const data = doc.toJS({ maxAliasCount: 20 }) as unknown
  if (!Array.isArray(data)) throw new Error('Patch must be a sequence')
  const rows = data.flatMap(step => step && typeof step === 'object' && Array.isArray(step.insert) ? step.insert : [])
  const expected = pkg.pluginKit?.patchEntries ?? [{ name: pkg.name, id: pkg.pluginKit?.pluginId }]
  for (const item of expected) {
    const matches = rows.filter(row => row?.name === item.name && row?.id === item.id)
    if (matches.length !== 1) throw new Error('Package/patch identity mismatch: ' + item.name)
  }
}
/** Load module exports and validate format without invoking business apply(). */
export async function checkModuleFormat(root: string): Promise<CheckedPlugin> {
  const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8')) as PackageManifest
  const identity = pkg.pluginKit?.pluginId
  if (!identity || !/^[a-z][a-z0-9-]*$/.test(identity)) throw new Error('pluginKit.pluginId is required')
  checkClientInject(pkg)
  if (pkg.pluginKit?.checks !== 'base' && pkg.pluginKit?.kind !== 'custom') checkPackageManifest(pkg)
  checkPatch(await readFile(join(root, 'cordis.patch.yml'), 'utf8'), pkg)
  const host = await readFile(join(root, 'lib/index.js'), 'utf8')
  if (pkg.type !== 'module' || !/(^|[\n;])\s*(export|import)\s/m.test(host) || host.includes('window.__ModuleLoader__')) throw new Error('Host must be ESM')
  const hostExports = await import(pathToFileURL(join(root, 'lib/index.js')).href + '?contract=' + Date.now())
  if (hostExports.name !== identity || typeof hostExports.apply !== 'function') throw new Error('Host exports invalid')
  if (!pkg.dsh?.client) return { pkg, host: hostExports }
  const source = await readFile(join(root, 'lib/client.js'), 'utf8')
  const registrations: { id: string; factory: (require: (id: string) => unknown) => Record<string, any> }[] = []
  vm.runInNewContext(source, { window: { __ModuleLoader__: { load: (value: typeof registrations[number]) => registrations.push(value) } } }, { timeout: 1000 })
  if (registrations.length !== 1 || registrations[0].id !== pkg.name) throw new Error('Client must register exactly one matching factory')
  const external = new Set([...reactModules, ...(pkg.dsh.client.inject ?? [])])
  const required = [...source.matchAll(/\brequire\(["']([^"']+)["']\)/g)].map(m => m[1])
  if (required.some(id => !external.has(id) || nodeModules.has(id))) throw new Error('Invalid client externals: ' + required.join(', '))
  const require = createRequire(join(root, 'package.json'))
  const client = registrations[0].factory(id => {
    if (!external.has(id)) throw new Error('Undeclared external ' + id)
    if (id === 'react' || id.startsWith('react/')) return require(id)
    return new Proxy({}, { get: (_target, key) => key === '__esModule' ? true : () => { throw new Error('Host capability unavailable: ' + String(key)) } })
  })
  if (client.name !== identity || typeof client.apply !== 'function') throw new Error('Client exports invalid')
  if (!Array.isArray(client.inject) || !client.inject.includes('sessions') || !client.inject.includes('uiSession')) throw new Error('Client service injection invalid')
  return { pkg, host: hostExports, client, source }
}
export async function checkBasicPlugin(root: string): Promise<CheckedPlugin> {
  const checked = await checkModuleFormat(root)
  const { pkg, host, client } = checked
  const identity = pkg.pluginKit!.pluginId
  if (pkg.pluginKit?.checks !== 'base' && ['host-tools', 'skill'].includes(pkg.pluginKit?.kind ?? '') && !pkg.pluginKit?.patchEntries) {
    const fixture = createHostFixture()
    try {
      await host!.apply(fixture.context)
      if (pkg.pluginKit?.kind === 'host-tools' && !fixture.tools.size || pkg.pluginKit?.kind === 'skill' && !fixture.skills.size) throw new Error('Host template registration missing')
    } finally { fixture.dispose() }
    if (fixture.tools.size || fixture.skills.size) throw new Error('Host template registration leaked')
  }
  await checkResources(root, pkg.pluginKit?.resources)
  if (!client) return checked
  const pages = pkg.pluginKit?.pages ?? (pkg.pluginKit?.tabId ? [{ id: pkg.pluginKit.tabId }] : [])
  const slots = pkg.pluginKit?.slots ?? []
  if (pages.length || slots.length) {
    const fixture = createSidebarFixture()
    try {
      await client.apply(fixture.context)
      if (fixture.tabs.size !== pages.length) throw new Error('Unexpected runtime pages')
      for (const page of pages) {
        const tab = fixture.tabs.get(page.id)
        if (!tab || tab.kind !== (page.kind ?? page.id) || !fixture.registrations.has('sidebar.right.pane.tab:' + (page.seatKey ?? page.id))) throw new Error('Runtime page identity invalid: ' + page.id)
        if (pkg.pluginKit?.checks !== 'base' && pkg.pluginKit?.kind !== 'custom' && (!Array.isArray(tab.guide) || !tab.guide.length)) throw new Error('Template page guide missing')
        if (page.entry !== false && !fixture.registrations.has('conversation.input.left:' + (page.entryId ?? identity + ':' + page.id + ':entry'))) throw new Error('Runtime page entry invalid')
      }
      for (const slot of slots) if (!fixture.registrations.has(slot.name + ':' + (slot.key ?? slot.id))) throw new Error('Runtime slot missing: ' + slot.name)
      checked.pageDefinitions = new Map(fixture.tabs)
    } finally { fixture.dispose() }
    if (fixture.tabs.size || fixture.registrations.size) throw new Error('Runtime registrations leaked after unload')
  }
  return checked
}
export async function checkTemplatePlugin(root: string, checked?: CheckedPlugin): Promise<void> {
  const result = checked ?? await checkBasicPlugin(root)
  const { pkg, client, source } = result
  if (!pkg.dsh?.client) return
  if (!['sidebar', 'workbench'].includes(pkg.pluginKit?.kind ?? '')) throw new Error('Template client kind invalid')
  const pages: NonNullable<NonNullable<PackageManifest['pluginKit']>['pages']> = pkg.pluginKit?.pages ?? [{ id: pkg.pluginKit?.tabId ?? '' }]
  const page = pages[0]
  if (pages.length !== 1 || page.id !== pkg.pluginKit?.pluginId || (page.kind ?? page.id) !== page.id || (page.seatKey ?? page.id) !== page.id || (page.entryId && page.entryId !== pkg.pluginKit?.pluginId + ':' + page.id + ':entry')) throw new Error('Template page/plugin identity mismatch')
  const definitions = result.pageDefinitions ?? (await checkBasicPlugin(root)).pageDefinitions
  const tab = definitions?.get(page.id)
  if (!Array.isArray(tab?.guide) || !tab.guide.length) throw new Error('Template page guide missing')
  if (!client?.inject.includes('sessions')) throw new Error('Template requires sessions')
  if (source?.includes('settings.register') || client?.inject.includes('tools')) throw new Error('Template must use native page services without tools')
}

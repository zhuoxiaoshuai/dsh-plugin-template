import { builtinModules } from 'node:module'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import vm from 'node:vm'
import type { UserConfig } from 'tsdown'
import { checkBasicPlugin, checkTemplatePlugin } from './build/check.ts'
export { checkModuleFormat, checkBasicPlugin, checkTemplatePlugin, checkPackageManifest } from './build/check.ts'
export type { CheckMode, CheckReport, CheckedPlugin } from './build/check.ts'
import { buildInStaging } from './build/staging.ts'
export { checkResources } from './build/resources.ts'
export interface PackageManifest {
  name: string; version?: string; type: string; main?: string; types?: string
  files?: string[]
  engines?: { node?: string; dsh?: string }
  exports?: Record<string, string | { types?: string; default?: string }>
  dsh?: { manifestVersion?: number; bundle?: { patch?: string }; client?: { platform?: string; inject?: string[]; external?: string[] } }
  pluginKit?: {
    pluginId: string; tabId?: string; kind: 'sidebar' | 'workbench' | 'host-tools' | 'skill' | 'custom'
    entry?: { host?: string; client?: string; workers?: Record<string, string> }
    pages?: { id: string; kind?: string; seatKey?: string; entry?: boolean; entryId?: string }[]; slots?: { name: string; key?: string; id?: string }[]
    resources?: (string | { path: string; kind?: 'file' | 'directory' | 'worker' })[]
    checks?: 'baseline' | 'template'
    /** Host release line this package targets, e.g. "0.2" or "0.3"; absent means 0.2. */
    dshLine?: string
    patchEntries?: { name: string; id: string }[]
  }
}
export const nodeModules = new Set([...builtinModules, ...builtinModules.map(id => 'node:' + id)])
export const reactModules = ['react', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'react-dom', 'react-dom/client']
export function createPluginBuildConfig(pkg: PackageManifest): UserConfig[] {
  for (const [name, source] of Object.entries(pkg.pluginKit?.entry?.workers ?? {})) {
    if (!/^[a-z][a-z0-9-]*$/.test(name) || name === 'index' || name === 'client') throw new Error('Invalid or reserved Worker output: ' + name)
    if (!source) throw new Error('Worker source is required')
  }
  for (const source of [pkg.pluginKit?.entry?.host, pkg.pluginKit?.entry?.client, ...Object.values(pkg.pluginKit?.entry?.workers ?? {})]) {
    if (source && (/^(?:[\/\\]|[a-z]:)/i.test(source) || source.replaceAll('\\', '/').split('/').includes('..'))) throw new Error('Build entry must be inside the consumer project: ' + source)
  }
  const external = new Set([...reactModules, ...(pkg.dsh?.client?.inject ?? [])])
  const define = { __PLUGIN_VERSION__: JSON.stringify(pkg.version || 'dev') }
  const configs: UserConfig[] = [{
    entry: { index: pkg.pluginKit?.entry?.host ?? 'src/index.ts', ...pkg.pluginKit?.entry?.workers },
    platform: 'node', format: ['esm'], dts: false, clean: false, outDir: 'lib', outExtensions: () => ({ js: '.js' }), sourcemap: true,
    define,
    deps: { alwaysBundle: [/^dsh-plugin-kit(?:\/|$)/], neverBundle: id => id.startsWith('@deepseek-ai/') || id === 'schemastery' || reactModules.includes(id) },
  }]
  if (pkg.dsh?.client) configs.push({
    entry: { client: pkg.pluginKit?.entry?.client ?? 'src/client/index.ts' }, platform: 'browser', target: 'es2024',
    format: ['cjs'], dts: false, clean: false, outDir: 'lib', outExtensions: () => ({ js: '.js' }), sourcemap: true,
    define,
    deps: { alwaysBundle: [/^dsh-plugin-kit(?:\/|$)/], neverBundle: id => external.has(id) },
    plugins: [{ name: 'dsh-browser-boundary', resolveId(source) {
      if (nodeModules.has(source) || /^dsh-plugin-kit\/(host|build|testing)(?:\/|$)/.test(source)) throw new Error('Browser cannot import ' + source)
      if (source.startsWith('@deepseek-ai/') && !external.has(source)) throw new Error('Undeclared DSH client module: ' + source)
      return null
    } }],
  })
  return configs
}
export async function wrapClient(root: string): Promise<void> {
  const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8')) as PackageManifest
  if (!pkg.dsh?.client) return
  const file = join(root, 'lib/client.js'), source = await readFile(file, 'utf8')
  if (source.startsWith('window.__ModuleLoader__.load({')) {
    const captured: { id?: string } = {}
    vm.runInNewContext(source, { window: { __ModuleLoader__: { load: (registration: { id: string }) => { captured.id = registration.id } } } }, { timeout: 1000 })
    if (captured.id !== pkg.name) throw new Error('Wrapped client module identity mismatch')
    return
  }
  const map = source.match(/\n?\/\/# sourceMappingURL=[^\r\n]*\s*$/)
  const body = map ? source.slice(0, map.index) : source
  await writeFile(file, 'window.__ModuleLoader__.load({\n id: ' + JSON.stringify(pkg.name) + ',\n factory: (require) => {\n var module = { exports: {} }; var exports = module.exports;\n' + body + '\n return module.exports;\n }\n});\n' + (map ? map[0].trim() + '\n' : ''))
}
export async function checkPlugin(root: string): Promise<void> {
  const checked = await checkBasicPlugin(root)
  if (checked.mode === 'template' && ['sidebar', 'workbench'].includes(checked.pkg.pluginKit?.kind ?? '')) await checkTemplatePlugin(root, checked)
  for (const warning of checked.warnings) console.warn('DSH contract warning: ' + warning)
  console.log('DSH spec conformance OK (' + checked.mode + (checked.warnings.length ? ', ' + checked.warnings.length + ' warnings' : '') + ')')
}
export async function buildPlugin(root = process.cwd()): Promise<void> {
  const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8')) as PackageManifest
  const { build } = await import('tsdown')
  const configs = createPluginBuildConfig(pkg)
  await buildInStaging(root, pkg, async staged => {
    for (const config of configs) await build({ ...config, cwd: root, config: false, outDir: join(staged, 'lib') })
    await wrapClient(staged)
    await checkPlugin(staged)
  })
}

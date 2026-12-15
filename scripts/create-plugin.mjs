import { mkdir, mkdtemp, readFile, readdir, writeFile, copyFile, stat, rename, rm, rmdir } from 'node:fs/promises'
import { resolve, join, basename, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { packKit } from './pack-kit.mjs'
const repository = resolve(dirname(fileURLToPath(import.meta.url)), '..')
export async function createPlugin({ dir, name, id, label, preset = 'sidebar', pages: pageList, tarball }) {
  if (!dir || !/^(@[a-z0-9-]+\/)?[a-z][a-z0-9-]*$/.test(name ?? '') || !/^[a-z][a-z0-9-]*$/.test(id ?? '') || !label?.trim()) throw new Error('Required: --dir, valid --name, --id, --label')
  if (!['sidebar', 'workbench', 'host-tools', 'skill', 'full'].includes(preset)) throw new Error('Unknown preset')
  const ui = preset === 'workbench', client = ui || preset === 'sidebar' || preset === 'full', hostTools = preset === 'host-tools' || preset === 'full'
  const wanted = typeof pageList === 'string' ? pageList.split(',').map(value => value.trim()).filter(Boolean) : (pageList ?? [])
  if (wanted.some(page => !/^[a-z][a-z0-9-]*$/.test(page))) throw new Error('Invalid --pages entry')
  if (new Set(wanted).size !== wanted.length) throw new Error('Duplicate --pages entry')
  if (wanted.length && !client) throw new Error('--pages requires a client preset')
  const pageIds = client ? (wanted.length ? wanted : [id]) : []
  const multi = pageIds.length > 1
  const kind = multi || preset === 'full' ? 'custom' : preset
  const destination = resolve(dir)
  const existing = await stat(destination).catch(error => { if (error.code === 'ENOENT') return undefined; throw error })
  if (existing && (!existing.isDirectory() || (await readdir(destination)).length)) throw new Error('Target must be absent or an empty directory')
  if (!tarball) throw new Error('An explicitly prepared --tarball is required')
  const packed = tarball
  const kit = JSON.parse(await readFile(join(repository, 'packages/plugin-kit/package.json'), 'utf8'))
  if (basename(packed) !== `dsh-plugin-kit-${kit.version}.tgz`) throw new Error('Prepared tarball must match this generator kit version: ' + kit.version)
  await mkdir(dirname(destination), { recursive: true })
  const staging = await mkdtemp(destination + '.dpk-')
  await mkdir(join(staging, 'vendor'), { recursive: true })
  try {
    await copyFile(packed, join(staging, 'vendor', basename(packed)))
    const pkg = {
      name, version: '0.1.0', type: 'module', engines: { node: '^24.22.3 || >=26.13.1', dsh: '>=0.2.2-rc.2 <0.3.0' }, main: 'lib/index.js', types: 'lib/types/index.d.ts',
      exports: { '.': { types: './lib/types/index.d.ts', default: './lib/index.js' }, ...(client ? { './client': { types: './lib/types/client/index.d.ts', default: './lib/client.js' } } : {}), './src/*': './src/*', './package.json': './package.json' },
      files: ['lib', 'src', 'cordis.patch.yml', 'README.md', ...(preset === 'skill' ? ['skills'] : [])],
      pluginKit: { pluginId: id, ...(client ? { tabId: pageIds[0], ...(multi ? { pages: pageIds.map((page, index) => ({ id: page, entry: index === 0 })) } : {}) } : {}), kind, checks: 'template', ...(preset === 'skill' ? { resources: [`skills/${id}/SKILL.md`] } : {}) },
      dsh: { manifestVersion: 1, bundle: { patch: './cordis.patch.yml' }, ...(client ? { client: { platform: 'web', inject: ['@deepseek-ai/dsh-client-ui-renderer', '@deepseek-ai/dsh-client-ui-sidebar-right', '@deepseek-ai/dsh-api-session-controller'] } } : {}) },
      ...(client ? { peerDependencies: { react: '^19.3.1', ...(ui ? { 'react-dom': '^19.3.1' } : {}) } } : {}),
      devDependencies: { 'dsh-plugin-kit': `file:vendor/${basename(packed)}`, typescript: '^6.0.3', tsdown: '^0.22.2', '@types/node': '^26.5.1', ...(client ? { react: '19.3.1', '@types/react': '~19.3.2' } : {}), ...(ui ? { 'react-dom': '19.3.1', '@types/react-dom': '~19.3.0' } : {}), ...(hostTools ? { '@deepseek-ai/cordis': '4.2.0-alpha.3', ...Object.fromEntries(['dsh-tools', 'dsh-agent', 'dsh-error', 'dsh-llm', 'dsh-scope', 'dsh-session', 'dsh-session-persistence', 'dsh-session-projection', 'dsh-storage', 'dsh-storage-domain', 'dsh-system-prompt', 'dsh-timeout', 'dsh-typert-protocol', 'dsh-user-approval', 'dsh-util-values', 'dsh-workspace'].map(peer => ['@deepseek-ai/' + peer, '0.2.3-alpha.4'])) } : {}) },
      scripts: { build: 'node scripts/build.mjs && tsc -p tsconfig.build.json', typecheck: 'tsc --noEmit --pretty false', ...(client && !ui ? { test: 'node --experimental-strip-types --test test/client.test.mjs' } : {}), check: 'npm run typecheck && npm run test --if-present && npm run build', 'pack:prepare': 'npm run build', 'pack:prepare:full': 'npm run check', prepack: 'npm run pack:prepare' },
    }
    const write = async (file, contents) => { await mkdir(dirname(join(staging, file)), { recursive: true }); await writeFile(join(staging, file), contents) }
    await write('package.json', JSON.stringify(pkg, null, 2) + '\n')
    await write('cordis.patch.yml', `- insert:\n    - id: ${id}\n      name: ${name}\n`)
    await write('tsconfig.json', JSON.stringify({ compilerOptions: { target: 'ES2024', module: 'ESNext', moduleResolution: 'Bundler', lib: ['ES2024', 'DOM', 'DOM.Iterable'], jsx: 'react-jsx', strict: true, skipLibCheck: true, allowImportingTsExtensions: true, rewriteRelativeImportExtensions: true, noEmit: true, types: ['node'] }, include: ['src'] }, null, 2))
    await write('tsconfig.build.json', JSON.stringify({ extends: './tsconfig.json', compilerOptions: { noEmit: false, emitDeclarationOnly: true, declaration: true, declarationMap: true, outDir: 'lib/types', rootDir: 'src' }, include: ['src'] }, null, 2))
    const template = async (file, values = {}) => { let content = await readFile(join(repository, 'templates', file), 'utf8'); for (const [key, value] of Object.entries(values)) content = content.replaceAll('{{' + key + '}}', value); return content }
    await write('scripts/build.mjs', await template('shared/build.mjs'))
    const pageEntries = pageIds.map((page, index) => ({ id: page, label: index === 0 ? label : `${label} · ${page}`, entry: index === 0 }))
    await write('src/identity.ts', [
      `export const PLUGIN_ID = ${JSON.stringify(id)}`,
      `export const TAB_ID = ${JSON.stringify(pageIds[0] ?? id)}`,
      'export const TAB_KIND = TAB_ID',
      `export const TAB_LABEL = ${JSON.stringify(label)}`,
      ...(client ? [`export const PAGES = ${JSON.stringify(pageEntries)} as const`] : []),
      '',
    ].join('\n'))
    await write('src/index.ts', await template(hostTools ? 'host-tools/host.ts' : preset === 'skill' ? 'skill/host.ts' : 'shared/host.ts', { TOOL: id.replaceAll('-', '_'), LABEL: JSON.stringify(label), ID: id }))
    const PAGE_EXPORT = ui ? 'WorkbenchPage' : 'Page'
    if (client && multi) {
      for (const page of pageIds) {
        if (ui) await write(`src/client/pages/${page}.tsx`, await readFile(join(repository, 'examples/workbench/page.tsx'), 'utf8'))
        else await write(`src/client/pages/${page}.ts`, await template('sidebar/page.ts'))
      }
      const imports = pageIds.map((page, index) => `import { ${PAGE_EXPORT} as page${index} } from './pages/${page}.${ui ? 'tsx' : 'ts'}'`).join('\n')
      const calls = pageEntries.map((page, index) => `  registerSidebarPage(ctx, { pluginId: PLUGIN_ID, tabId: ${JSON.stringify(page.id)}, label: ${JSON.stringify(page.label)}, description: ${JSON.stringify(page.label)}, icon, page: page${index}${page.entry ? '' : ', entry: false'} })`).join('\n')
      await write('src/client/index.ts', [
        "import { createElement as h } from 'react'",
        "import { registerSidebarPage } from 'dsh-plugin-kit/client'",
        "import { PLUGIN_ID } from '../identity.ts'",
        imports,
        'export const name = PLUGIN_ID',
        "export const inject = ['slots', 'sessions', 'uiSession', 'sidebarRightTabs', 'sidebarRight']",
        `const icon = ({ size = 16 }: { size?: number }) => h('svg', { width: size, height: size, viewBox: '0 0 16 16', 'aria-hidden': true }, h('rect', { x: 2, y: 2, width: 12, height: 12, rx: 2, fill: 'none', stroke: 'currentColor' }))`,
        'export function apply(ctx: unknown): void {',
        calls,
        '}',
        '',
      ].join('\n'))
    } else if (client) {
      await write('src/client/index.ts', await template('shared/client.ts', { PAGE: PAGE_EXPORT, EXT: ui ? 'tsx' : 'ts' }))
      if (ui) await write('src/client/page.tsx', await readFile(join(repository, 'examples/workbench/page.tsx'), 'utf8'))
      else await write('src/client/page.ts', await template('sidebar/page.ts'))
    }
    if (preset === 'skill') await write(`skills/${id}/SKILL.md`, `---\nname: ${id}\ndescription: ${JSON.stringify(label)}\n---\n\n# ${label}\n\n在这里编写技能说明。\n`)
    if (client && !ui) {
      const expectations = pageEntries.map(page => [
        `  assert.ok(fixture.tabs.has(${JSON.stringify(page.id)}), 'tab ${page.id}')`,
        `  assert.ok(fixture.registrations.has('sidebar.right.pane.tab:${page.id}'), 'seat ${page.id}')`,
        page.entry
          ? `  assert.ok(fixture.registrations.has('conversation.input.left:' + PLUGIN_ID + ':${page.id}:entry'), 'entry ${page.id}')`
          : `  assert.equal(fixture.registrations.has('conversation.input.left:' + PLUGIN_ID + ':${page.id}:entry'), false, 'entry ${page.id} stays off')`,
      ].join('\n')).join('\n')
      await write('test/client.test.mjs', [
        "import test from 'node:test'",
        "import assert from 'node:assert/strict'",
        "import { createSidebarFixture } from 'dsh-plugin-kit/testing'",
        "import { apply } from '../src/client/index.ts'",
        "import { PLUGIN_ID } from '../src/identity.ts'",
        `test('client registers ${pageIds.length} page(s) and releases them on unload', async () => {`,
        '  const fixture = createSidebarFixture()',
        '  await apply(fixture.context)',
        `  assert.equal(fixture.tabs.size, ${pageIds.length})`,
        expectations,
        '  fixture.dispose()',
        '  assert.equal(fixture.tabs.size, 0)',
        '  assert.equal(fixture.registrations.size, 0)',
        '})',
        '',
      ].join('\n'))
    }
    await write('.gitignore', 'node_modules/\nlib/\n*.tgz\n!vendor/*.tgz\n.npm-cache/\n.dpk-build-*/\n.dpk-build.lock/\n')
    await write('.npmrc', 'legacy-peer-deps=true\n')
    await write('AGENTS.md', `# ${name}\n\n编辑 src 后运行 npm run check。Host 保持 ESM，Client 保持模块工厂。页签 prop → uiSession key，主视图 uiSession key；inject 必须含 sessions 与 uiSession。dsh.client.inject 只能写 0.2.3 有客户端 bundle 的包。禁止 settings.register。${client ? '业务页面在 src/client/page，接入使用公共库。' : '使用宿主工具/技能注册体系。'}\n`)
    await write('README.md', `# ${label}\n\n由 dsh-plugin-kit ${kit.version} 生成，类型：${preset}。\n\n运行 npm install、npm run check、npm pack，再用 dsh plugin --profile web add <tgz> 安装。普通打包执行构建及产物检查；完整检查使用 npm run pack:prepare:full。默认尚无业务测试（NOT_RUN），添加 test 命令后 check 会运行它。\n\n公共库位于 vendor/，仅构建时使用。升级需显式替换 tgz 并更新开发依赖。${ui ? '\n\nUI 使用 kit 自带组件，不依赖宿主组件包；真实宿主兼容以验收记录为准。模拟数据仅用于页面开发，请替换为业务数据。' : ''}\n`)
    if (existing) await rmdir(destination)
    await rename(staging, destination)
    return destination
  } catch (error) {
    // Only our freshly created sibling staging directory is removed.
    if (resolve(staging).startsWith(destination + '.dpk-')) await rm(staging, { recursive: true, force: true })
    throw error
  }
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), options = {}
  for (let i = 0; i < args.length; i += 2) { if (!args[i].startsWith('--') || !args[i + 1]) throw new Error('Use --key value arguments'); options[args[i].slice(2)] = args[i + 1] }
  options.tarball ??= await packKit()
  console.log(await createPlugin(options))
}

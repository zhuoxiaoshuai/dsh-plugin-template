import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, writeFile, readFile, readdir } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { buildPlugin, checkModuleFormat, checkBasicPlugin, checkTemplatePlugin, checkPackageManifest, wrapClient } from '../packages/plugin-kit/lib/build.js'
import { createRun, coverageStatus } from '../scripts/support/run.mjs'
import { command } from '../scripts/support/process.mjs'

async function consumer() {
  await mkdir('artifacts/build-tests', { recursive: true })
  const root = await mkdtemp(resolve('artifacts/build-tests/run-'))
  await mkdir(join(root, 'src'))
  const pkg = { name: 'delivery-test', version: '1.0.0', type: 'module', files: ['lib', 'cordis.patch.yml'], pluginKit: { pluginId: 'delivery-test', kind: 'custom', checks: 'base', entry: { workers: { worker: 'src/worker.ts' } }, resources: [{ path: 'lib/worker.js', kind: 'worker' }, { path: 'lib/assets', kind: 'directory' }] } }
  const save = () => writeFile(join(root, 'package.json'), JSON.stringify(pkg))
  await save()
  await writeFile(join(root, 'cordis.patch.yml'), '- insert:\n    - id: delivery-test\n      name: delivery-test\n')
  await writeFile(join(root, 'src/index.ts'), "export const name='delivery-test'; export function apply(){throw Error('business apply must not run')}\n")
  await writeFile(join(root, 'src/worker.ts'), "export const version='old'\n")
  await mkdir(join(root, 'lib/assets'), { recursive: true })
  await writeFile(join(root, 'lib/assets/reference.txt'), 'kept resource')
  return { root, pkg, save }
}
test('staged build removes retired workers, preserves declared resources, and rolls back invalid output', async () => {
  const { root, pkg, save } = await consumer()
  await buildPlugin(root)
  const previous = await readFile(join(root, 'lib/index.js'), 'utf8')
  await writeFile(join(root, 'src/index.ts'), "export const name='wrong'; export function apply(){}\n")
  await assert.rejects(buildPlugin(root), /Host exports invalid/)
  assert.equal(await readFile(join(root, 'lib/index.js'), 'utf8'), previous)
  await writeFile(join(root, 'src/index.ts'), "export const name='delivery-test'; export function apply(){}\n")
  delete pkg.pluginKit.entry.workers
  pkg.pluginKit.resources = [{ path: 'lib/assets', kind: 'directory' }]
  await save()
  await buildPlugin(root)
  assert.deepEqual((await readdir(join(root, 'lib'))).sort(), ['assets', 'index.js', 'index.js.map'])
  assert.equal(await readFile(join(root, 'lib/assets/reference.txt'), 'utf8'), 'kept resource')
  assert.ok(!(await readdir(root)).some(name => name.startsWith('.dpk-build-')))
  pkg.pluginKit.resources = [{ path: 'lib', kind: 'directory' }]
  await save()
  await assert.rejects(buildPlugin(root), /conflicts/)
  pkg.pluginKit.resources = [{ path: 'lib/missing.js', kind: 'worker' }]
  await save()
  await assert.rejects(buildPlugin(root), /no matching build entry/)
})
test('format checks never invoke apply; custom page mappings pass while template mappings remain strict', async () => {
  const { root, pkg, save } = await consumer()
  await buildPlugin(root)
  pkg.dsh = { client: { inject: [] } }
  pkg.pluginKit.pages = [{ id: 'type', kind: 'business-kind', seatKey: 'seat', entryId: 'legacy-entry' }]
  await save()
  await writeFile(join(root, 'lib/client.js'), `window.__ModuleLoader__.load({id:'delivery-test',factory:()=>({name:'delivery-test',inject:['sessions','uiSession'],apply(ctx){ctx.effect(()=>{const tab=ctx.sidebarRightTabs.register({id:'type',kind:'business-kind'});const body=ctx.slots.register({name:'sidebar.right.pane.tab',key:'seat'},()=>null);const entry=ctx.slots.register({name:'conversation.input.left',id:'legacy-entry'},()=>null);return()=>{entry();body();tab()}})}})});`)
  await checkModuleFormat(root)
  await checkBasicPlugin(root)
  await assert.rejects(checkTemplatePlugin(root), /Template client kind invalid/)
  pkg.pluginKit.kind = 'sidebar'
  await save()
  await assert.rejects(checkTemplatePlugin(root), /Template page\/plugin identity mismatch/)
})
test('wrapping retains factory exports and sourcemap reference without nested wrappers', async () => {
  const { root, pkg, save } = await consumer()
  pkg.dsh = { client: { inject: [] } }; await save()
  await writeFile(join(root, 'lib/client.js'), "Object.defineProperty(exports, Symbol.toStringTag,{value:'Module'}); exports.name='delivery-test'; exports.apply=()=>{};\n//# sourceMappingURL=client.js.map\n")
  await wrapClient(root)
  const first = await readFile(join(root, 'lib/client.js'), 'utf8')
  await wrapClient(root)
  assert.equal(await readFile(join(root, 'lib/client.js'), 'utf8'), first)
  assert.equal(first.match(/window\.__ModuleLoader__\.load/g).length, 1)
  assert.ok(first.endsWith('//# sourceMappingURL=client.js.map\n'))
})
test('package contract treats engines.dsh as optional but validates a declared range', () => {
  const manifest = {
    name: 'manifest-test', type: 'module', main: 'lib/index.js', types: 'lib/types/index.d.ts',
    exports: { '.': { types: './lib/types/index.d.ts', default: './lib/index.js' } },
    files: ['lib'], dsh: { manifestVersion: 1 },
  }
  checkPackageManifest(manifest)
  checkPackageManifest({ ...manifest, engines: { node: '>=24', dsh: '>=0.2.2-rc.2 <0.3.0' } })
  assert.throws(() => checkPackageManifest({ ...manifest, engines: { dsh: '>=0.1.2-rc.1 <0.2.0' } }), /engines\.dsh/)
  assert.throws(() => checkPackageManifest({ ...manifest, dsh: { manifestVersion: 0 } }), /manifestVersion/)
  assert.throws(() => checkPackageManifest({ ...manifest, exports: { '.': './lib/index.js' } }), /exports\["\."\]/)
})
test('run failures replace stale latest evidence and preserve primary errors despite cleanup failures', async () => {
  const root = resolve('artifacts/run-tests')
  const first = await createRun('test', {}, root); first.report.status = 'PASS'; await first.finish()
  const second = await createRun('test', {}, root)
  second.report.status = 'FAIL'; second.report.error = 'prepare failed'
  await second.cleanup(async () => { throw Error('cleanup failed') })
  await second.finish()
  const latest = JSON.parse(await readFile(join(root, 'latest.json'), 'utf8'))
  assert.equal(latest.runId, second.report.runId)
  assert.equal(latest.error, 'prepare failed'); assert.equal(latest.cleanupErrors.length, 1)
  assert.equal(coverageStatus([{ status: 'PASS' }, { status: 'NOT_RUN' }]), 'INCOMPLETE')
})
test('bounded process execution records failed and timed-out commands', async () => {
  const run = await createRun('process-tests')
  const logFile = join(run.directory, 'commands.log')
  await assert.rejects(command(process.execPath, ['-e', 'process.exit(7)'], { logFile }), /Command failed/)
  await assert.rejects(command(process.execPath, ['-e', 'setInterval(()=>{},1000)'], { logFile, timeoutMs: 100 }), /timed out/)
  const log = await readFile(logFile, 'utf8')
  assert.match(log, /"code":7/); assert.match(log, /"timedOut":true/)
})

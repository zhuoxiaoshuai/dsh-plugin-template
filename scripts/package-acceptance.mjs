import { Worker } from 'node:worker_threads'
import { mkdir, readFile, writeFile, realpath, cp, rm, stat } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { resolve, join } from 'node:path'
import assert from 'node:assert/strict'
import { createPlugin } from './create-plugin.mjs'
import { packKit } from './pack-kit.mjs'
import { command, npmCli } from './support/process.mjs'
import { createRun, artifact } from './support/run.mjs'

const run = await createRun('package', { scenarios: ['sidebar', 'workbench', 'host-tools', 'skill', 'custom', 'skill-directory', 'filesystem-skill'] })
const report = run.report
try {
  const tarball = await packKit(run.directory)
  report.artifacts.push(await artifact(tarball, { kind: 'kit' }))
  for (const scenario of report.input.scenarios) {
    const item = { id: scenario, status: 'RUNNING', businessTests: 'NOT_RUN' }
    report.scenarios.push(item)
    const destination = join(run.directory, scenario), dir = join(destination, 'consumer'), packages = join(destination, 'packages')
    try {
      await mkdir(packages, { recursive: true })
      const preset = scenario === 'custom' ? 'sidebar' : ['skill-directory', 'filesystem-skill'].includes(scenario) ? 'skill' : scenario
      const id = 'acceptance-' + scenario
      await createPlugin({ dir, name: id, id, label: '验收 ' + scenario, preset, tarball })
      await assert.rejects(createPlugin({ dir, name: 'no-overwrite', id: 'no-overwrite', label: 'Forbidden', tarball }), /empty/)
      let manifest = JSON.parse(await readFile(join(dir, 'package.json'), 'utf8'))
      if (scenario === 'custom') {
        manifest.pluginKit = { ...manifest.pluginKit, checks: 'baseline', kind: 'custom', entry: { client: 'src/client/index.tsx', workers: { worker: 'src/worker.ts' } }, pages: [{ id: 'first', kind: 'business-first', seatKey: 'first-seat', entryId: 'legacy-first' }, { id: 'second', entry: false }], slots: [{ name: 'tool.call.toolview', key: 'sample_tool' }], resources: [{ path: 'lib/worker.js', kind: 'worker' }, { path: 'assets', kind: 'directory' }] }
        manifest.files.push('assets')
        await mkdir(join(dir, 'assets')); await writeFile(join(dir, 'assets/reference.txt'), 'Bundled reference')
        await writeFile(join(dir, 'src/worker.ts'), "import { parentPort } from 'node:worker_threads'\nparentPort?.postMessage('ready')\n")
        await writeFile(join(dir, 'src/client/index.tsx'), `import {createElement as h} from 'react'
import {registerSidebarPage} from 'dsh-plugin-kit/client'
export const name=${JSON.stringify(id)}
export const inject=['slots','sessions','uiSession','sidebarRightTabs','sidebarRight']
export function apply(ctx:any){
  ctx.effect(()=>{const tab=ctx.sidebarRightTabs.register({id:'first',kind:'business-first'});const body=ctx.slots.register({name:'sidebar.right.pane.tab',key:'first-seat'},()=>h('div',{},'Custom page'));const entry=ctx.slots.register({name:'conversation.input.left',id:'legacy-first'},()=>h('button'));return()=>{entry();body();tab()}},'custom-page')
  registerSidebarPage(ctx,{pluginId:name,tabId:'second',label:'second',description:'second',entry:false,icon:()=>h('i'),page:()=> <div>Business page</div>})
  ctx.effect(()=>ctx.slots.inject('tool.call.toolview',()=>ctx.slots.register({name:'tool.call.toolview',key:'sample_tool'},()=>h('div',{},'Tool card'))),'card')
}
`)
      } else if (scenario === 'skill-directory') {
        manifest.pluginKit.resources = [{ path: 'skills', kind: 'directory' }]
        await mkdir(join(dir, `skills/${id}/references`), { recursive: true })
        await writeFile(join(dir, `skills/${id}/references/rules.md`), 'Bundled rules')
      } else if (scenario === 'filesystem-skill') {
        const generated = manifest
        await cp(resolve('examples/skill-filesystem'), dir, { recursive: true })
        manifest = JSON.parse(await readFile(join(dir, 'package.json'), 'utf8'))
        Object.assign(manifest, { scripts: generated.scripts, devDependencies: generated.devDependencies })
      }
      await writeFile(join(dir, 'package.json'), JSON.stringify(manifest, null, 2))
      await writeFile(join(dir, '.npmrc'), 'fetch-retries=0\nfetch-timeout=30000\nregistry=https://registry.npmjs.org\nlegacy-peer-deps=true\n')
      const npm = (args, phase) => command(process.execPath, [npmCli(), ...args], { cwd: dir, env: { ...process.env, npm_config_cache: resolve('.npm-cache') }, logFile: join(destination, phase + '.log') })
      await npm(['install', '--ignore-scripts', '--no-audit', '--no-fund'], 'install')
      const dependency = await realpath(join(dir, 'node_modules/dsh-plugin-kit'))
      assert.ok(dependency.startsWith(dir), 'kit must be installed from the bundled tarball')
      await npm(['run', 'check'], 'check')
      if (scenario === 'sidebar') {
        // A controlled test-command probe verifies gate routing, not business behavior.
        manifest.scripts.test = 'node scripts/test-command-probe.mjs'
        await writeFile(join(dir, 'scripts/test-command-probe.mjs'), "import {writeFile} from 'node:fs/promises'; await writeFile('test-invoked','fixture test command ran')\n")
        await writeFile(join(dir, 'package.json'), JSON.stringify(manifest, null, 2))
        const ordinary = await npm(['run', 'pack:prepare'], 'ordinary-gate')
        assert.equal(await stat(join(dir, 'test-invoked')).then(() => true, error => { if (error.code === 'ENOENT') return false; throw error }), false)
        assert.equal(ordinary.match(/DSH spec conformance OK/g)?.length, 1)
        const full = await npm(['run', 'pack:prepare:full'], 'full-gate')
        assert.equal(await readFile(join(dir, 'test-invoked'), 'utf8'), 'fixture test command ran')
        assert.equal(full.match(/DSH spec conformance OK/g)?.length, 1)
        item.gateChecks = ['ordinary: no test command, one artifact check', 'full: test command invoked, one artifact check']
      }
      if (scenario === 'custom') {
        const worker = new Worker(join(dir, 'lib/worker.js'))
        try {
          const ready = new Promise((accept, reject) => { worker.once('message', accept); worker.once('error', reject); worker.once('exit', () => reject(Error('Worker exited before ready'))) })
          assert.equal(await Promise.race([ready, new Promise((_, reject) => { const timer = setTimeout(() => reject(Error('Worker ready timed out')), 10000); timer.unref() })]), 'ready')
        } finally { await worker.terminate() }
      }
      const text = await npm(['pack', '--ignore-scripts', '--json', '--pack-destination', packages], 'pack')
      const [packed] = JSON.parse(text.slice(text.indexOf('[')))
      assert.ok(packed.files.some(file => file.path === 'lib/index.js'))
      assert.ok(packed.files.some(file => file.path === 'lib/index.js.map'), 'Source map omitted')
      assert.ok(packed.files.some(file => file.path === 'lib/types/index.d.ts'), 'Host declarations omitted')
      assert.ok(packed.files.some(file => file.path === 'lib/types/index.d.ts.map'), 'Declaration map omitted')
      assert.equal(packed.files.some(file => file.path === 'lib/client.js'), ['sidebar', 'workbench'].includes(preset))
      if (['sidebar', 'workbench'].includes(preset)) assert.ok(packed.files.some(file => file.path === 'lib/types/client/index.d.ts'), 'Client declarations omitted')
      assert.ok(!packed.files.some(file => /^(vendor|examples|test|scripts)\//.test(file.path)))
      const kitImport = /(?:\bfrom\s*|\brequire\s*\(\s*|\bimport\s*\(\s*)['"]dsh-plugin-kit(?:\/|['"])/
      assert.ok(!kitImport.test(await readFile(join(dir, 'lib/index.js'), 'utf8')))
      if (manifest.dsh.client) {
        const client = await readFile(join(dir, 'lib/client.js'), 'utf8')
        assert.ok(!kitImport.test(client)); assert.ok(!/\brequire\s*\(\s*['"]node:/.test(client))
      }
      if (scenario === 'filesystem-skill') {
        for (const path of ['skills/example/SKILL.md', 'skills/example/references/rules.md', 'skills/example/scripts/status.mjs']) assert.ok(packed.files.some(file => file.path === path), 'Filesystem resource omitted: ' + path)
        assert.equal(createRequire(join(dir, 'package.json')).resolve('example-skill-filesystem/package.json'), join(dir, 'package.json'))
      }
      const receipt = await artifact(join(packages, packed.filename), { scenario, name: packed.name, version: packed.version })
      item.package = receipt; report.artifacts.push(receipt)
      item.status = 'PASS'; report.checks.push(scenario + ': isolated install/typecheck/build/contracts/pack; business tests NOT_RUN')
      await run.cleanup(() => rm(join(dir, 'node_modules'), { recursive: true, force: true }))
    } catch (error) { item.status = 'FAIL'; item.error = error.stack }
  }
  report.status = report.scenarios.some(item => item.status !== 'PASS') ? 'FAIL' : 'PASS'
} catch (error) { report.status = 'FAIL'; report.error = error.stack }
finally {
  await run.finish()
  if (report.status !== 'PASS') process.exitCode = 1
  console.log(JSON.stringify(report, null, 2))
}

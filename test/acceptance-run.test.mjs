import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, writeFile, rm } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { startPreview } from '../scripts/preview.mjs'
import { command } from '../scripts/support/process.mjs'
import { packKit } from '../scripts/pack-kit.mjs'

test('parallel previews have independent bundles and outputs', async () => {
  const previews = []
  try {
    const results = await Promise.allSettled([startPreview(), startPreview()])
    for (const result of results) if (result.status === 'fulfilled') previews.push(result.value)
    for (const result of results) if (result.status === 'rejected') throw result.reason
    assert.notEqual(previews[0].output, previews[1].output)
    await writeFile(join(previews[0].output, 'marker.txt'), 'first run only')
    assert.equal(await fetch(previews[0].url + 'marker.txt').then(response => response.text()), 'first run only')
    assert.equal(await fetch(previews[1].url + 'marker.txt').then(response => response.status), 404)
  } finally {
    for (const preview of previews) {
      await new Promise((accept, reject) => preview.server.close(error => error ? reject(error) : accept()))
      await rm(preview.output, { recursive: true, force: true })
    }
  }
})
test('a preview preparation failure writes a fresh failure report instead of retaining PASS', async () => {
  await mkdir('artifacts/acceptance-run-tests', { recursive: true })
  const root = await mkdtemp(resolve('artifacts/acceptance-run-tests/run-'))
  await writeFile(join(root, 'latest.json'), JSON.stringify({ status: 'PASS', runId: 'old' }))
  await assert.rejects(command(process.execPath, ['scripts/ui-acceptance.mjs'], { env: { ...process.env, DPK_UI_OUTPUT_ROOT: root, PLAYWRIGHT_CHANNEL: 'kit-missing-browser' }, logFile: join(root, 'command.log') }), /Command failed/)
  const report = JSON.parse(await readFile(join(root, 'latest.json'), 'utf8'))
  assert.equal(report.status, 'FAIL'); assert.notEqual(report.runId, 'old')
  assert.equal(JSON.parse(await readFile(report.reportPath, 'utf8')).runId, report.runId)
})
test('kit archives are immutable by version and include a content receipt', async () => {
  await mkdir('artifacts/kit-archive-tests', { recursive: true })
  const root = await mkdtemp(resolve('artifacts/kit-archive-tests/run-'))
  const tarball = await packKit(root)
  assert.equal(await packKit(root), tarball)
  const pkg = JSON.parse(await readFile('packages/plugin-kit/package.json', 'utf8'))
  const manifest = JSON.parse(await readFile(join(root, 'kit', pkg.version, 'manifest.json'), 'utf8'))
  assert.equal(manifest.package.path, tarball)
  assert.match(manifest.package.sha256, /^[a-f0-9]{64}$/)
  await writeFile(tarball, 'different historical content')
  await assert.rejects(packKit(root), /Refusing different contents/)
  assert.equal(await readFile(tarball, 'utf8'), 'different historical content')
})

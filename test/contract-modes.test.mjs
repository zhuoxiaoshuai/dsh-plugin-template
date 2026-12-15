import test from 'node:test'
import assert from 'node:assert/strict'
import { checkPackageManifest } from '../packages/plugin-kit/lib/build.js'

function manifest(pluginKit) {
  return {
    name: 'mode-test', type: 'module', main: 'lib/index.js', types: 'lib/types/index.d.ts', files: ['lib'],
    exports: { '.': { types: './lib/types/index.d.ts', default: './lib/index.js' } },
    dsh: { manifestVersion: 1 },
    pluginKit,
  }
}
test('baseline passes an undeclared host range with a warning', () => {
  const report = checkPackageManifest(manifest({ pluginId: 'mode-test', kind: 'sidebar', checks: 'baseline' }))
  assert.equal(report.mode, 'baseline')
  assert.deepEqual(report.errors, [])
  assert.ok(report.warnings.some(warning => warning.startsWith('engines.dsh must admit 0.2.x')))
})
test('template fails the same manifest without a host range', () => {
  const report = checkPackageManifest(manifest({ pluginId: 'mode-test', kind: 'sidebar', checks: 'template' }))
  assert.equal(report.mode, 'template')
  assert.ok(report.errors.some(error => /engines\.dsh must admit 0\.2\.x/.test(error)))
})
test('baseline still fails a declared but wrong host range', () => {
  const pkg = manifest({ pluginId: 'mode-test', kind: 'sidebar', checks: 'baseline' })
  pkg.engines = { dsh: '>=0.3.0' }
  const report = checkPackageManifest(pkg)
  assert.ok(report.errors.some(error => /engines\.dsh must admit 0\.2\.x/.test(error)))
})
test('custom kind no longer skips the contract', () => {
  const pkg = manifest({ pluginId: 'mode-test', kind: 'custom' })
  pkg.dsh.manifestVersion = 2
  const report = checkPackageManifest(pkg)
  assert.equal(report.mode, 'baseline')
  assert.ok(report.warnings.some(warning => warning.includes('pluginKit.checks is not declared')))
  assert.ok(report.errors.includes('dsh.manifestVersion must be 1'))
})
test('pluginKit.dshLine moves the host range rule to the declared line', () => {
  const pkg = manifest({ pluginId: 'mode-test', kind: 'sidebar', checks: 'baseline', dshLine: '0.3' })
  pkg.engines = { dsh: '>=0.3.0-rc.2 <0.4.0' }
  assert.deepEqual(checkPackageManifest(pkg).errors, [])
  pkg.engines = { dsh: '>=0.2.2-rc.2 <0.3.0' }
  assert.ok(checkPackageManifest(pkg).errors.some(error => /engines\.dsh must admit 0\.3\.x/.test(error)))
})
test('an unparsable dshLine is an error, not a silent fallback', () => {
  const pkg = manifest({ pluginId: 'mode-test', kind: 'sidebar', checks: 'baseline', dshLine: '0.3-rc' })
  pkg.engines = { dsh: '>=0.3.0-rc.2 <0.4.0' }
  assert.ok(checkPackageManifest(pkg).errors.some(error => error.startsWith('pluginKit.dshLine must be a major.minor host line')))
})
test('unknown client packages fail in both modes', () => {
  for (const checks of ['baseline', 'template']) {
    const pkg = manifest({ pluginId: 'mode-test', kind: 'sidebar', checks })
    pkg.engines = { dsh: '>=0.2.2-rc.2 <0.3.0' }
    pkg.dsh.client = { platform: 'web', inject: ['@deepseek-ai/dsh-client-ui-renderer', 'not-a-dsh-package'] }
    pkg.exports['./client'] = { types: './lib/types/client/index.d.ts', default: './lib/client.js' }
    const report = checkPackageManifest(pkg)
    assert.ok(report.errors.includes('Unknown client package in dsh.client.inject: not-a-dsh-package'), checks)
  }
})

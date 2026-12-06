import { mkdir, mkdtemp, writeFile, rename, readFile, stat, rm } from 'node:fs/promises'
import { resolve, join, dirname } from 'node:path'
import { createHash, randomUUID } from 'node:crypto'

export async function atomicJson(path, value) {
  await mkdir(dirname(path), { recursive: true })
  const temporary = path + '.' + randomUUID() + '.tmp'
  try { await writeFile(temporary, JSON.stringify(value, null, 2) + '\n'); await rename(temporary, path) }
  finally { await rm(temporary, { force: true }) }
}
export async function artifact(path, extra = {}) {
  path = resolve(path)
  const bytes = await readFile(path)
  return { ...extra, path, bytes: (await stat(path)).size, sha256: createHash('sha256').update(bytes).digest('hex') }
}
export function coverageStatus(scenarios) {
  return scenarios.some(item => item.status !== 'PASS') ? 'INCOMPLETE' : 'COMPLETE'
}
export async function createRun(kind, input = {}, outputRoot = resolve('artifacts', kind)) {
  await mkdir(outputRoot, { recursive: true })
  const directory = await mkdtemp(join(outputRoot, 'run-'))
  const report = { schemaVersion: 1, runId: directory.split(/[\\/]/).at(-1), run: directory, startedAt: new Date().toISOString(), status: 'RUNNING', coverage: 'INCOMPLETE', input, inputSha256: createHash('sha256').update(JSON.stringify(input)).digest('hex'), environment: { node: process.version, platform: process.platform, arch: process.arch }, checks: [], scenarios: [], artifacts: [], cleanupErrors: [] }
  await atomicJson(join(directory, 'report.json'), report)
  return {
    directory, report,
    async cleanup(action) { try { await action() } catch (error) { report.cleanupErrors.push(String(error.stack ?? error)) } },
    async finish(latest = join(outputRoot, 'latest.json')) {
      if (report.cleanupErrors.length && report.status === 'PASS') report.status = 'FAIL'
      report.finishedAt = new Date().toISOString()
      report.coverage = report.scenarios.length ? coverageStatus(report.scenarios) : report.status === 'PASS' ? 'COMPLETE' : 'INCOMPLETE'
      await atomicJson(join(directory, 'report.json'), report)
      await atomicJson(latest, { ...report, reportPath: join(directory, 'report.json') })
      return report
    },
  }
}

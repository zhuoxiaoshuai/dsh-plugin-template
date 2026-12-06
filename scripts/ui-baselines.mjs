// One kit-owned component baseline; historical host-primitive comparisons are retired.
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { command } from './support/process.mjs'
import { createRun } from './support/run.mjs'
const kit = JSON.parse(await readFile('packages/plugin-kit/package.json', 'utf8'))
const baseline = 'kit-' + kit.version
const run = await createRun('ui-baselines', { baseline })
const report = run.report
for (const script of ['ui-acceptance.mjs', 'ui-v2-acceptance.mjs']) {
  const outputRoot = join(run.directory, script.replace('.mjs', ''))
  try {
    await command(process.execPath, ['scripts/' + script], { env: { ...process.env, DPK_BASELINE: baseline, DPK_UI_OUTPUT_ROOT: outputRoot }, logFile: join(run.directory, script + '.log') })
    const child = JSON.parse(await readFile(join(outputRoot, 'latest.json'), 'utf8'))
    report.scenarios.push({ baseline, script, status: child.status, reportPath: child.reportPath })
  } catch (error) { report.scenarios.push({ baseline, script, status: 'FAIL', error: error.stack }) }
}
report.status = report.scenarios.some(item => item.status === 'FAIL') ? 'FAIL' : report.scenarios.some(item => item.status === 'NOT_RUN') ? 'NOT_RUN' : 'PASS'
await run.finish()
if (report.status !== 'PASS') process.exitCode = 1
console.log(JSON.stringify(report, null, 2))

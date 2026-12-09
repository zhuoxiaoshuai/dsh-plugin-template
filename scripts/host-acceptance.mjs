// Run only in a disposable DSH_HOME. Never install into the user's profile.
import { mkdir, writeFile, readFile, realpath, rm } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { spawn } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import { setTimeout as delay } from 'node:timers/promises'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { npm } from './support/process.mjs'
import { command as executeCommand, stopChild } from './support/process.mjs'
import { createRun, artifact } from './support/run.mjs'
const candidates = [process.env.DSH_DESKTOP_APP, 'D:/install/DeepSeek Harness', 'D:/install/deepseek herness',
  process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, 'Programs', 'DeepSeek Harness'),
  process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, 'Programs', 'deepseek herness')].filter(Boolean)
const desktop = candidates.find(path => existsSync(join(path, 'DeepSeek Harness.exe'))) ?? candidates[0]
const executable = join(desktop, 'DeepSeek Harness.exe')
const cli = join(desktop, 'resources/app.asar/dsh/node_modules/@deepseek-ai/dsh-desktop-host/lib/cli.js')
const acceptance = await createRun('host', { pluginDirectory: resolve(process.env.DSH_TEST_PLUGIN_DIR || '.'), desktop })
const run = acceptance.directory, work = join(run, 'work'), profile = join(run, 'profiles/web')
const env = { ...process.env, ELECTRON_RUN_AS_NODE: '1', DSH_HOME: run, DSH_TELEMETRY_DISABLED: '1' }
const pluginDirectory = resolve(process.env.DSH_TEST_PLUGIN_DIR || '.')
async function waitForPanelText(locator, predicate, timeout = 15000) {
  const deadline = Date.now() + timeout
  while (Date.now() < deadline) {
    const text = await locator.first().innerText().catch(() => '')
    if (predicate(text)) return text
    await delay(200)
  }
  throw new Error('Timed out waiting for sidebar panel text after session switch')
}
let workbench = false, TAB_LABEL
const report = acceptance.report
Object.assign(report, { version: 'NOT_RUN', baseline: '0.2.3-alpha.4 (source)', desktop, clientInject: [], uiSession: 'NOT_RUN', sessionSwitch: 'NOT_RUN', split: 'NOT_RUN', hide: 'NOT_RUN', close: 'NOT_RUN', uninstall: 'NOT_RUN', reload: 'NOT_RUN', desktopNative: 'NOT_RUN' })
let host, browser, log = '', stage = 'environment'
const redact = value => value.replace(/token=[^\s"&]+/g, 'token=REDACTED')
async function command(args) {
  return executeCommand(executable, ['--expose-internals', cli, ...args], { cwd: work, env, timeoutMs: 120000, logFile: join(run, 'cli.log'), redact })
}

try {
  const metadata = JSON.parse(await readFile(join(pluginDirectory, 'package.json'), 'utf8'))
  workbench = metadata.pluginKit.kind === 'workbench'
  report.clientInject = metadata.dsh?.client?.inject ?? []
  report.plugin = { name: metadata.name, version: metadata.version }
  ;({ TAB_LABEL } = await import(pathToFileURL(join(pluginDirectory, 'src/identity.ts')).href))
  if (!existsSync(executable)) { report.status = 'NOT_RUN'; report.reason = 'Set DSH_DESKTOP_APP to an installed Desktop directory'; }
  else {
    await mkdir(work); await mkdir(profile, { recursive: true }); await mkdir(join(run, 'storages'))
    report.version = ((await command(['--version'])).trim().split(/\r?\n/).map(line => line.trim()).find(line => /^\d+\.\d+\.\d+/.test(line))) ?? 'UNKNOWN'
    stage = 'install'
    const output = npm(['pack', '--json', '--pack-destination', run], pluginDirectory)
    const [packed] = JSON.parse(output.slice(output.lastIndexOf('\n[') >= 0 ? output.lastIndexOf('\n[') + 1 : output.indexOf('[')))
    report.artifacts.push(await artifact(join(run, packed.filename), { name: packed.name, version: packed.version, scenario: workbench ? 'workbench' : 'sidebar' }))
    await writeFile(join(profile, 'pnpm-workspace.yaml'), 'packages:\n  - .\nnodeLinker: hoisted\nautoInstallPeers: false\n')
    await writeFile(join(run, 'install.log'), redact(await command(['plugin', '--profile', 'web', 'add', join(run, packed.filename)])))
    const installed = await realpath(join(profile, 'node_modules', packed.name)); assert.ok(installed.startsWith(profile))
    report.checks.push('CLI installs the release tgz inside an isolated profile')
    const timestamp = new Date().toISOString()
    const secondWork = join(run, 'second-work'); await mkdir(secondWork)
    await writeFile(join(run, 'storages/workspace.json'), JSON.stringify({ unit: { name: 'workspace', version: 2 }, global: { initialized: true, workspaceIds: ['kit-acceptance', 'kit-second'], archivedSessionIds: [] }, tables: { workspaces: { 'kit-acceptance': { path: work, title: 'Plugin Kit 验证', sessionIds: [], createdAt: timestamp, updatedAt: timestamp }, 'kit-second': { path: secondWork, title: '第二验证工作区', sessionIds: [], createdAt: timestamp, updatedAt: timestamp } } } }))
    stage = 'boot'
    host = spawn(executable, ['--expose-internals', cli, 'web', '--no-open', '--host', '127.0.0.1', '--port', '0'], { cwd: work, env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
    host.stdout.on('data', data => { log += data }); host.stderr.on('data', data => { log += data })
    let url; const deadline = Date.now() + 55000
    while (Date.now() < deadline) { assert.equal(host.exitCode, null, 'Host exited before ready'); url = log.match(/dsh web: (http:\/\/127\.0\.0\.1:\d+\/\?token=\S+)/)?.[1]; if (url) break; await delay(250) }
    assert.ok(url, 'Host did not emit ready URL')
    browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || 'msedge', headless: true })
    const page = await browser.newPage({ viewport: { width: 1440, height: 980 } })
    const visible = async locator => locator.isVisible().catch(() => false)
    const mask = page.locator('[role="presentation"] [aria-hidden="true"]')
    // 0.2.3 may leave an onboarding or workspace modal mask over the sidebar after navigation/reload.
    const dismissOverlay = async () => {
      for (const name of ['继续', '稍后配置']) {
        const button = page.getByRole('button', { name, exact: true })
        if (await visible(button)) await button.click()
      }
      if (!await mask.evaluateAll(nodes => nodes.some(node => node.getClientRects().length))) return
      await page.keyboard.press('Escape')
      if (await mask.evaluateAll(nodes => nodes.some(node => node.getClientRects().length))) await mask.last().click({ position: { x: 1, y: 1 } }).catch(() => {})
      await page.waitForFunction(() => ![...document.querySelectorAll('[role="presentation"] [aria-hidden="true"]')].some(node => node.getClientRects().length), null, { timeout: 5000 }).catch(() => {})
    }
    const errors = []; page.on('pageerror', error => errors.push(error.message))
    stage = 'onboarding'; await page.goto(url)
    const declaration = page.getByText(/^(内测声明|预览版说明)$/)
    if (await declaration.waitFor({ state: 'visible', timeout: 5000 }).then(() => true).catch(() => false)) await page.getByRole('button', { name: '继续', exact: true }).click()
    const later = page.getByRole('button', { name: '稍后配置', exact: true })
    if (await later.waitFor({ state: 'visible', timeout: 5000 }).then(() => true).catch(() => false)) await later.click()
    await dismissOverlay()
    stage = 'workspace'
    const entry = page.getByRole('button', { name: TAB_LABEL, exact: true })
    if (!await entry.count()) { await page.getByRole('button', { name: '选择工作区', exact: true }).click(); await page.getByText('Plugin Kit 验证', { exact: true }).last().click() }
    await dismissOverlay()
    const saved = page.getByText('新会话', { exact: true }).last(); if (await saved.count()) await saved.click()
    await page.locator('[data-sidebar-right-session]:not([hidden])').first().waitFor({ state: 'attached', timeout: 20000 })
    stage = 'open'; await entry.first().click()
    if (workbench) {
      const heading = page.getByRole('heading', { name: '组件工作台', exact: true }); await heading.waitFor({ timeout: 15000 }); report.uiSession = 'PASS'
      report.checks.push('Workbench client and styles load from the release tgz using kit-owned components')
      await page.getByRole('button', { name: '新增服务', exact: true }).click()
      const dialog = page.getByRole('dialog', { name: '新增服务', exact: true }); await dialog.getByLabel('服务名称', { exact: false }).fill('真实宿主组件示例')
      await dialog.getByRole('button', { name: '保存', exact: true }).click(); await dialog.waitFor({ state: 'hidden' }); await page.getByText('已新增 真实宿主组件示例', { exact: true }).waitFor()
      await page.getByRole('button', { name: '更多操作', exact: true }).click(); await page.getByRole('menu').waitFor(); await page.keyboard.press('Escape'); await page.getByRole('menu').waitFor({ state: 'hidden' })
      report.checks.push('Real host modal/form submission and menu keyboard dismissal')
      await page.reload(); await heading.waitFor({ timeout: 15000 }); await dismissOverlay(); report.reload = 'PASS'
    } else {
    const panel = page.getByText(/^空白页 .+/); await panel.first().waitFor({ timeout: 15000 }); report.uiSession = 'PASS'
    const firstIdentity = await panel.first().innerText(); assert.ok(firstIdentity.length > 4)
    report.checks.push('Real module loader opens the native sidebar page with a conversation ID')
    await entry.first().click(); await panel.first().waitFor(); assert.equal(await panel.count(), 1)
    report.checks.push('Repeated opening does not duplicate the native page')
    stage = 'hide'; await page.getByRole('button', { name: '收起右侧边栏', exact: true }).click(); await panel.first().waitFor({ state: 'hidden' }); await entry.first().click(); await panel.first().waitFor(); assert.equal(await panel.first().innerText(), firstIdentity); report.hide = 'PASS'
    stage = 'close'; await page.getByRole('button', { name: '关闭', exact: true }).first().click(); await panel.first().waitFor({ state: 'hidden' }); await entry.first().click(); await panel.first().waitFor(); report.close = 'PASS'
    stage = 'session switch'; await page.getByRole('button', { name: '选择工作区', exact: true }).click(); await page.getByText('第二验证工作区', { exact: true }).filter({ visible: true }).last().click();
    const visiblePanel = page.getByText(/^空白页 .+/).filter({ visible: true }); if (!await visiblePanel.count()) await entry.first().click();
    await waitForPanelText(visiblePanel, text => text !== firstIdentity, 20000)
    await page.getByRole('button', { name: '选择工作区', exact: true }).click(); await page.getByText('Plugin Kit 验证', { exact: true }).filter({ visible: true }).last().click(); if (!await visiblePanel.count()) await entry.first().click(); await visiblePanel.first().waitFor(); await waitForPanelText(visiblePanel, text => text === firstIdentity, 20000); report.sessionSwitch = 'PASS'
    report.checks.push('Hide/reveal, close/reopen and session ownership remain correct')
    await page.reload(); await dismissOverlay(); if (!await visible(visiblePanel.first())) await entry.first().click({ force: true }); await visiblePanel.first().waitFor({ timeout: 20000 }); assert.equal(await visiblePanel.first().innerText(), firstIdentity); report.reload = 'PASS'
    stage = 'split'; const laterAgain = page.getByRole('button', { name: '稍后配置', exact: true }); if (await laterAgain.waitFor({ state: 'visible', timeout: 5000 }).then(() => true).catch(() => false)) { await laterAgain.click(); await laterAgain.waitFor({ state: 'hidden' }) }
    await page.locator('button[data-sidebar-right-mode="fullscreen"]').first().click({ force: true })
    await page.getByRole('button', { name: '分栏', exact: true }).first().click({ force: true })
    await page.waitForFunction(() => [...document.querySelectorAll('button[aria-label="分栏"]')].filter(n => n.getClientRects().length).length === 2)
    await visiblePanel.first().waitFor(); assert.equal(await visiblePanel.first().innerText(), firstIdentity); report.split = 'PASS'; report.checks.push('Native split preserves the page occurrence')
    }
    assert.deepEqual(errors, [])
    await page.screenshot({ path: join(run, 'host.png') })
    await writeFile(join(run, 'ui-inventory.txt'), await page.locator('body').innerText())
    await writeFile(join(run, 'button-inventory.json'), JSON.stringify(await page.getByRole('button').evaluateAll(nodes => nodes.map(n => ({ text: n.textContent, label: n.getAttribute('aria-label'), title: n.getAttribute('title') }))), null, 2))
    await browser.close(); browser = undefined; await stopChild(host); host = undefined
    stage = 'uninstall'; await writeFile(join(run, 'uninstall.log'), redact(await command(['plugin', '--profile', 'web', 'remove', packed.name])))
    const manifest = JSON.parse(await readFile(join(profile, 'package.json'), 'utf8')); assert.ok(!manifest.dsh.profile.bundles.includes(packed.name)); report.uninstall = 'PASS'
    report.status = 'PASS'; report.checks.push('Isolated profile uninstall removes the bundle registration')
  }
} catch (error) {
  report.status = 'FAIL'; report.stage = stage; report.error = redact(error.stack)
  try { const pages = await browser?.pages(); const page = pages?.[0]; if (page) { await page.screenshot({ path: join(run, 'failure.png') }); await writeFile(join(run, 'failure.txt'), await page.locator('body').innerText()) } } catch {}
  process.exitCode = 1
}
finally {
  await acceptance.cleanup(async () => { await browser?.close() })
  await acceptance.cleanup(() => stopChild(host))
  if (report.status === 'PASS' && !report.cleanupErrors.length) {
    for (const name of ['profiles', 'work', 'second-work', 'sessions', 'storages', '.credentials.yaml']) {
      await acceptance.cleanup(() => rm(join(run, name), { recursive: true, force: true }))
    }
    report.temporaryEnvironment = report.cleanupErrors.length ? 'PARTIAL' : 'REMOVED'
  }
  if (report.cleanupErrors.length && report.status === 'PASS') report.status = 'FAIL'
  report.scenarios.push({ id: workbench ? 'web-workbench' : 'web-sidebar', status: report.status }, { id: 'native-desktop', status: 'NOT_RUN' })
  await acceptance.cleanup(() => writeFile(join(run, 'host.log'), redact(log)))
  await acceptance.finish(resolve('artifacts/host/latest' + (workbench ? '-workbench' : '') + '.json'))
  if (report.status === 'FAIL') process.exitCode = 1
  console.log(JSON.stringify(report, null, 2))
}

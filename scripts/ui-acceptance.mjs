import { chromium } from 'playwright'
import { mkdir, readFile, rm } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { createRun, artifact } from './support/run.mjs'
import assert from 'node:assert/strict'
import { startPreview } from './preview.mjs'
const { version: kitVersion } = JSON.parse(await readFile(new URL('../packages/plugin-kit/package.json', import.meta.url), 'utf8'))
const baseline = process.env.DPK_BASELINE || `kit-${kitVersion}`
const run = await createRun('ui', { baseline, suite: 'core', components: 'kit-owned' }, process.env.DPK_UI_OUTPUT_ROOT ? resolve(process.env.DPK_UI_OUTPUT_ROOT) : resolve('artifacts/ui/core'))
const output = join(run.directory, 'screenshots'), previewOutput = join(run.directory, 'preview')
const report = run.report; Object.assign(report, { baseline, screenshots: [], pageErrors: [] })
let browser, server, url
try {
  await mkdir(output, { recursive: true })
  ;({ server, url } = await startPreview(0, { outputDirectory: previewOutput }))
  browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || 'msedge', headless: true })
  const page = await browser.newPage({ viewport: { width: 800, height: 1000 } })
  page.on('pageerror', error => report.pageErrors.push(error.message))
  await page.goto(url)
  await page.getByRole('heading', { name: '组件工作台', exact: true }).waitFor()
  const check = (name) => report.checks.push(name)
  await page.getByRole('button', { name: '选择 service-1', exact: true }).click()
  assert.ok(await page.getByRole('button', { name: '确认操作', exact: true }).isVisible()); check('table stable selection and detail')
  await page.getByRole('button', { name: '下一页', exact: true }).click(); assert.match(await page.getByRole('navigation', { name: '分页' }).innerText(), /第 2/); check('controlled pagination')
  await page.getByRole('columnheader').getByRole('button', { name: '名称', exact: true }).click(); assert.equal(await page.locator('th[aria-sort="ascending"]').count(), 1); check('controlled readonly table sorting')
  await page.getByRole('button', { name: '展开 服务资源', exact: true }).click(); await page.getByRole('button', { name: '测试服务', exact: true }).waitFor(); check('lazy tree loading')
  const tree = page.getByRole('treeitem').filter({ has: page.getByRole('button', { name: '说明', exact: true }) }).first()
  await tree.focus(); await page.keyboard.press('ArrowRight'); await page.getByRole('button', { name: '接入说明', exact: true }).waitFor(); check('tree keyboard expansion')
  await page.getByRole('button', { name: '展开 失败节点', exact: true }).click(); await page.getByRole('alert').filter({ hasText: '模拟节点加载失败' }).waitFor(); await page.getByRole('tree').getByRole('button', { name: '重试', exact: true }).click(); await page.getByRole('button', { name: '恢复资源', exact: true }).waitFor(); check('node error and explicit lazy-load retry')
  const separator = page.getByRole('separator', { name: '调整左右区域宽度' })
  const before = Number(await separator.getAttribute('aria-valuenow')); await separator.focus(); await page.keyboard.press('ArrowRight'); assert.equal(Number(await separator.getAttribute('aria-valuenow')), before + 10); check('keyboard split resizing')
  const sepBox = await separator.boundingBox(); await page.mouse.move(sepBox.x + 4, sepBox.y + 30); await page.mouse.down(); await page.mouse.move(sepBox.x + 24, sepBox.y + 30); await page.mouse.up(); assert.equal(Number(await separator.getAttribute('aria-valuenow')), before + 30); check('pointer split resizing')
  await page.getByRole('button', { name: '新增服务', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: '新增服务', exact: true })
  await dialog.waitFor()
  await dialog.getByRole('button', { name: '保存', exact: true }).click(); assert.ok(await dialog.getByText('请填写服务名称').isVisible()); check('form validation')
  await dialog.getByLabel('服务名称', { exact: false }).fill('测试新增服务')
  await dialog.getByLabel('服务名称', { exact: false }).dispatchEvent('keydown', { key: 'Enter', isComposing: true }); assert.match(await page.getByTestId('submission-count').innerText(), /0/); check('form IME does not submit')
  await dialog.getByRole('button', { name: '保存', exact: true }).focus(); await page.keyboard.press('Tab'); assert.equal(await dialog.getByRole('button', { name: '关闭弹窗' }).evaluate(node => node === document.activeElement), true)
  await page.keyboard.press('Shift+Tab'); assert.equal(await dialog.getByRole('button', { name: '保存', exact: true }).evaluate(node => node === document.activeElement), true); check('dialog traps forward and backward Tab')
  await page.setViewportSize({ width: 320, height: 1000 }); await page.screenshot({ path: `${output}/320-dialog.png` }); report.screenshots.push('320-dialog.png')
  assert.ok(await dialog.evaluate(node => node.scrollWidth <= node.clientWidth + 1)); check('dialog content fits 320px viewport'); await page.setViewportSize({ width: 800, height: 1000 })
  await dialog.getByLabel('模拟保存失败').check()
  await dialog.getByRole('button', { name: '保存', exact: true }).click()
  await dialog.getByRole('button', { name: '提交中…', exact: true }).dispatchEvent('click'); assert.match(await page.getByTestId('submission-count').innerText(), /1/); check('busy submit button rejects repeat clicks')
  await page.mouse.click(5, 5); assert.ok(await dialog.isVisible()); check('busy dialog refuses backdrop')
  await page.keyboard.press('Escape'); assert.ok(await dialog.isVisible()); check('busy dialog refuses Escape')
  await dialog.getByText('模拟保存失败，输入已保留').waitFor(); assert.equal(await dialog.getByLabel('服务名称', { exact: false }).inputValue(), '测试新增服务'); check('failed form retains draft')
  await dialog.getByLabel('模拟保存失败').uncheck()
  await dialog.getByRole('button', { name: '保存', exact: true }).click(); await dialog.waitFor({ state: 'hidden' }); assert.match(await page.getByTestId('submission-count').innerText(), /2/); check('single submission per action')
  assert.equal(await page.getByRole('button', { name: '新增服务', exact: true }).evaluate(node => node === document.activeElement), true); check('dialog restores focus')
  await page.getByRole('button', { name: '更多操作', exact: true }).click(); await page.getByRole('menuitem', { name: '弹窗与菜单', exact: true }).click()
  const nested = page.getByRole('dialog', { name: '弹窗中的操作菜单', exact: true }); await nested.waitFor()
  await nested.getByRole('button', { name: '弹窗菜单', exact: true }).click(); await page.getByRole('menu').waitFor(); await page.keyboard.press('Escape'); await page.getByRole('menu').waitFor({ state: 'hidden' }); assert.ok(await nested.isVisible()); check('nested menu owns first Escape')
  await page.keyboard.press('Escape'); await nested.waitFor({ state: 'hidden' })
  await page.getByRole('button', { name: '更多操作', exact: true }).click(); await page.getByRole('menuitem', { name: '弹窗与菜单', exact: true }).click(); await nested.waitFor()
  const boundsDialog = await nested.boundingBox(); await page.mouse.move(boundsDialog.x + 20, boundsDialog.y + 20); await page.mouse.down(); await page.mouse.move(5, 5); await page.mouse.up(); assert.ok(await nested.isVisible()); check('drag from dialog onto backdrop does not dismiss')
  await page.mouse.click(5, 5); await nested.waitFor({ state: 'hidden' }); check('idle backdrop click dismisses')
  await page.getByRole('button', { name: '异步资源', exact: true }).click()
  const search = page.getByRole('combobox'); await search.waitFor(); await search.fill('slow'); await page.waitForTimeout(280); await search.fill('fast'); await page.getByRole('option', { name: '搜索结果 fast', exact: true }).waitFor(); await page.waitForTimeout(400); assert.equal(await page.getByRole('option', { name: '搜索结果 slow', exact: true }).count(), 0); check('async search drops stale replies')
  await search.dispatchEvent('keydown', { key: 'Enter', isComposing: true }); assert.ok(await search.isVisible()); check('IME does not select or submit')
  await search.press('Enter'); await search.waitFor({ state: 'hidden' })
  await page.getByRole('button', { name: '搜索结果 fast', exact: true }).click(); await search.waitFor(); await search.fill('error'); await page.getByText('模拟搜索加载失败', { exact: true }).waitFor(); assert.equal(await page.getByRole('option').count(), 0); await search.press('Escape'); check('search failure has no stale selectable options')
  for (const width of [320, 480, 800]) {
    await page.setViewportSize({ width, height: 1000 })
    for (const theme of ['light', 'dark']) {
      await page.evaluate(theme => { document.documentElement.dataset.theme = theme; document.documentElement.style.colorScheme = theme }, theme)
      await page.screenshot({ path: `${output}/${width}-${theme}.png`, fullPage: true }); report.screenshots.push(`${width}-${theme}.png`)
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `document overflow at ${width}`)
    }
  }
  check('320/480/800px, light/dark, no document overflow')
  await page.setViewportSize({ width: 320, height: 1000 }); await page.getByRole('button', { name: '筛选环境', exact: true }).click(); await page.getByRole('combobox').waitFor()
  const bounds = await page.locator('.dpk-listbox').boundingBox(); assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= 321); check('portal stays inside narrow viewport')
  await page.evaluate(() => window.__dpkShowcase.unmount()); await page.waitForTimeout(300); assert.equal(await page.locator('style[data-plugin="dsh-plugin-kit"]').count(), 0); assert.equal(await page.locator('.dpk-listbox').count(), 0); check('unmount releases styles and portal')
  assert.deepEqual(report.pageErrors, []); report.status = 'PASS'
} catch (error) { report.status = 'FAIL'; report.error = error.stack; process.exitCode = 1 }
finally {
  await run.cleanup(async () => { await browser?.close() })
  await run.cleanup(async () => { if (server) await new Promise((accept, reject) => server.close(error => error ? reject(error) : accept())) })
  for (const screenshot of report.screenshots) await run.cleanup(async () => { report.artifacts.push(await artifact(join(output, screenshot), { scenario: 'core', kind: 'screenshot' })) })
  if (report.status === 'PASS') await run.cleanup(() => rm(previewOutput, { recursive: true, force: true }))
  report.scenarios.push({ id: 'core', status: report.status })
  await run.finish()
  if (report.status === 'FAIL') process.exitCode = 1
  console.log(JSON.stringify(report, null, 2))
}

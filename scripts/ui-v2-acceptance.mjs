import { chromium } from 'playwright'
import { mkdir, readFile, rm } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { createRun, artifact } from './support/run.mjs'
import assert from 'node:assert/strict'
import { startPreview } from './preview.mjs'
const { version: kitVersion } = JSON.parse(await readFile(new URL('../packages/plugin-kit/package.json', import.meta.url), 'utf8'))
const baseline = process.env.DPK_BASELINE || `kit-${kitVersion}`
const run = await createRun('ui', { baseline, suite: 'composition', components: 'kit-owned' }, process.env.DPK_UI_OUTPUT_ROOT ? resolve(process.env.DPK_UI_OUTPUT_ROOT) : resolve('artifacts/ui/composition'))
const output = join(run.directory, 'screenshots'), previewOutput = join(run.directory, 'preview')
const report = run.report; Object.assign(report, { baseline, screenshots: [], pageErrors: [] })
let browser, server, url
try {
  await mkdir(output, { recursive: true })
  ;({ server, url } = await startPreview(0, { outputDirectory: previewOutput }))
  browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || 'msedge', headless: true })
  const page = await browser.newPage({ viewport: { width: 800, height: 1000 } }); page.on('pageerror', e => report.pageErrors.push(e.message))
  const check = text => report.checks.push(text)
  await page.goto(url + '?demo=v2')
  await page.getByRole('button', { name: '受控资源', exact: true }).click()
  const search = page.getByRole('combobox'); await search.waitFor(); assert.ok(await search.evaluate(node => node === document.activeElement))
  assert.equal(await page.locator('.dpk-listbox').evaluate(node => getComputedStyle(node).backgroundColor), 'rgb(23, 32, 51)')
  await page.getByRole('option', { name: '远程候选' }).click(); await page.getByRole('button', { name: '独立选中标签', exact: true }).waitFor(); check('remote data, initial focus, independent selected label and local portal theme')
  await page.getByRole('button', { name: '独立选中标签', exact: true }).click(); await search.waitFor(); await page.getByRole('button', { name: '切换选择禁用' }).click(); await search.waitFor({ state: 'hidden' }); check('disabling closes the popup')
  await page.getByRole('button', { name: '自定义资源', exact: true }).click(); await search.fill('a'); assert.equal(await page.getByRole('option').count(), 1); assert.match(await page.getByRole('option').innerText(), /Alpha.*自定义/); await search.press('Escape'); check('custom filtering and rendering')
  await page.getByRole('button', { name: '忽略取消资源', exact: true }).click(); await search.fill('old'); await page.waitForTimeout(40); await search.fill('new'); await page.getByRole('option', { name: '最新 new', exact: true }).waitFor(); await page.waitForTimeout(500); assert.equal(await page.getByRole('option', { name: '最新 old', exact: true }).count(), 0); await search.press('Escape'); check('ignored AbortSignal still cannot publish old search')
  await page.getByRole('button', { name: '打开身份表单' }).click(); let form = page.getByRole('dialog', { name: '身份表单', exact: true }); await form.getByRole('button', { name: '保存', exact: true }).click()
  await page.evaluate(() => window.dispatchEvent(new Event('lab:change-form'))); await form.getByLabel('对象名称').waitFor(); await page.waitForTimeout(450); assert.ok(await form.isVisible()); assert.equal(await form.getByLabel('对象名称').inputValue(), '草稿 b'); assert.ok(await form.evaluate(element => element.contains(document.activeElement)), 'old focus restoration must not steal focus from the reopened form'); assert.equal(await page.getByTestId('lab-submit-count').innerText(), '1'); await form.getByRole('button', { name: '取消', exact: true }).click(); check('old submission and focus restoration cannot affect reopened form identity')
  await page.getByRole('button', { name: '身份动作', exact: true }).click(); await page.getByRole('button', { name: '切换动作身份' }).click(); await page.waitForTimeout(350); assert.equal(await page.getByText('旧动作回写', { exact: true }).count(), 0); check('action identity suppresses old callbacks')
  await page.getByRole('button', { name: '展开 并行节点 A', exact: true }).click(); await page.getByRole('button', { name: '展开 并行节点 B', exact: true }).click(); await page.getByRole('button', { name: '完成 a', exact: true }).waitFor(); await page.getByRole('button', { name: '完成 b', exact: true }).waitFor(); check('parallel tree nodes both load')
  const first = page.locator('[role=treeitem][data-tree-id=a]'); await first.focus(); await page.keyboard.press('ArrowDown'); assert.equal(await page.getByTestId('lab-tree-selected').innerText(), '未选择'); await page.keyboard.press('Enter'); assert.equal(await page.getByTestId('lab-tree-selected').innerText(), 'a-child'); check('tree keyboard focus and controlled selection are separate')
  const vertical = page.getByRole('separator', { name: '调整上下区域高度' }); await vertical.scrollIntoViewIfNeeded(); await vertical.focus(); const initialSize = Number(await vertical.getAttribute('aria-valuenow')); await page.keyboard.press('ArrowDown'); assert.equal(Number(await vertical.getAttribute('aria-valuenow')), initialSize + 10); const box = await vertical.boundingBox(); await page.mouse.move(box.x + 20, box.y + 3); await page.mouse.down(); await page.mouse.move(box.x + 20, box.y + 23); await page.mouse.up(); assert.equal(Number(await vertical.getAttribute('aria-valuenow')), initialSize + 30); check('vertical split keyboard, batched pointer and final flush')
  await page.getByRole('button', { name: '切换保留数据刷新' }).click(); assert.ok(await page.getByText('稳定结果', { exact: true }).isVisible()); assert.equal(await page.locator('.dpk-table-wrap').getAttribute('aria-busy'), 'true'); assert.ok(await page.getByRole('button', { name: '行操作', exact: true }).isVisible()); check('table retains stable rows and row actions while refreshing')
  await page.getByRole('button', { name: '打开组合弹窗' }).click(); const dialog = page.getByRole('dialog', { name: '组合弹窗', exact: true }); await dialog.waitFor()
  await dialog.getByRole('button', { name: '弹窗资源', exact: true }).click(); await search.waitFor(); await search.press('Escape'); assert.ok(await dialog.isVisible()); check('portaled select owns first Escape')
  await dialog.getByRole('button', { name: '分组菜单', exact: true }).click(); await page.getByRole('menuitem', { name: '更多选项', exact: true }).focus(); await page.getByRole('menuitem', { name: '子菜单操作', exact: true }).waitFor(); await page.keyboard.press('Escape'); assert.ok(await dialog.isVisible()); check('host grouped submenu yields Escape before dialog')
  // A menu elsewhere in the document must not suppress this dialog's local Escape.
  await page.evaluate(() => { const menu = document.createElement('div'); menu.setAttribute('role', 'menu'); menu.id = 'unrelated-menu'; document.body.append(menu) })
  await dialog.getByLabel('弹窗输入').focus(); await page.keyboard.press('Escape'); await dialog.waitFor({ state: 'hidden' }); await page.evaluate(() => document.getElementById('unrelated-menu')?.remove()); check('unrelated menu does not block dialog closure')
  await page.goto(url + '?demo=lifecycle'); await page.getByText('连接：保留；视图：1', { exact: true }).waitFor(); await page.getByRole('button', { name: '隐藏或显示视图' }).click(); assert.ok(await page.getByText('连接：保留；视图：1', { exact: true }).isVisible()); await page.getByRole('button', { name: '挂载或卸载视图' }).click(); await page.getByText('连接：保留；视图：0', { exact: true }).waitFor(); await page.getByRole('button', { name: '显式关闭连接' }).click(); await page.getByText('连接：关闭；视图：0', { exact: true }).waitFor(); check('view hide and detach preserve business connection until explicit closure')
  await page.goto(url + '?demo=iframe'); await page.frameLocator('iframe').getByText('本地 iframe 示例').waitFor(); await page.getByRole('button', { name: '发送慢请求' }).click(); await page.getByRole('button', { name: '更换 iframe' }).click(); await page.frameLocator('iframe').getByText('本地 iframe 示例').waitFor(); await page.waitForTimeout(450); assert.ok(await page.getByText('已更换 iframe', { exact: true }).isVisible()); await page.getByRole('button', { name: '发送新请求' }).click(); await page.getByText('回复 new', { exact: true }).waitFor(); check('frame replacement rejects late replies; new frame receives only new generation')
  await page.goto(url + '?demo=resource')
  for (const width of [320, 480, 800]) {
    await page.setViewportSize({ width, height: 1000 })
    for (const theme of ['light', 'dark']) {
      await page.evaluate(theme => { document.documentElement.dataset.theme = theme; document.documentElement.style.colorScheme = theme }, theme)
      await page.screenshot({ path: `${output}/${width}-${theme}.png`, fullPage: true }); report.screenshots.push(`${width}-${theme}.png`)
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
    }
    if (width === 320) { await page.getByRole('button', { name: '查看详情', exact: true }).click(); await page.getByRole('button', { name: '返回资源列表', exact: true }).click() }
    if (width === 480) { await page.getByRole('button', { name: '收起侧栏', exact: true }).click(); await page.getByRole('button', { name: '展开侧栏', exact: true }).waitFor() }
  }
  check('responsive resource list/detail and independent fold preference across widths and themes')
  await page.goto(url + '?demo=v2'); await page.getByRole('button', { name: '打开组合弹窗' }).click(); await page.getByRole('button', { name: '弹窗资源', exact: true }).click(); await search.waitFor(); await page.evaluate(() => window.__dpkShowcase.unmount()); await page.waitForTimeout(100); assert.equal(await page.locator('[data-dpk-popup]').count(), 0); assert.equal(await page.locator('style[data-plugin="dsh-plugin-kit"]').count(), 0); check('unmount releases owned portals and styles')
  assert.deepEqual(report.pageErrors, []); report.status = 'PASS'
} catch (error) { report.status = 'FAIL'; report.error = error.stack; process.exitCode = 1 }
finally {
  await run.cleanup(async () => { await browser?.close() })
  await run.cleanup(async () => { if (server) await new Promise((accept, reject) => server.close(error => error ? reject(error) : accept())) })
  for (const screenshot of report.screenshots) await run.cleanup(async () => { report.artifacts.push(await artifact(join(output, screenshot), { scenario: 'composition', kind: 'screenshot' })) })
  if (report.status === 'PASS') await run.cleanup(() => rm(previewOutput, { recursive: true, force: true }))
  report.scenarios.push({ id: 'composition', status: report.status })
  await run.finish()
  if (report.status === 'FAIL') process.exitCode = 1
  console.log(JSON.stringify(report, null, 2))
}

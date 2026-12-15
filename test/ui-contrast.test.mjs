// 最小视觉门禁：kit 的别名必须指向宿主真实存在的 token，主按钮与错误文字必须过 4.5:1。
// 宿主色值随仓冻结在 fixtures/host-alias-snapshot.json；宿主升级后先确认版本再重抄快照。
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const snapshot = JSON.parse(await readFile(new URL('./fixtures/host-alias-snapshot.json', import.meta.url), 'utf8'))
const kitSource = await readFile(new URL('../packages/plugin-kit/src/ui-style.ts', import.meta.url), 'utf8')
const providerSource = await readFile(new URL('../packages/plugin-kit/src/ui/provider.tsx', import.meta.url), 'utf8')
const kitCss = kitSource.slice(kitSource.indexOf('`') + 1, kitSource.lastIndexOf('`'))
const hint = `宿主 alias 快照可能已过期：先确认宿主版本再更新快照（test/fixtures/host-alias-snapshot.json，snapshotDate=${snapshot.snapshotDate}，来源 ${snapshot.snapshotSources?.[0] ?? '未标注'}）`

const ALIAS_PAIRS = [
  ['label-error', '--dsw-alias-state-error-primary'],
  ['input-bg', '--dsw-alias-bg-layer-2'],
  ['input-border', '--dsw-alias-border-l2'],
  ['input-label', '--dsw-alias-label-secondary'],
  ['menu-bg', '--dsw-alias-bg-overlay'],
  ['modal-bg', '--dsw-alias-bg-layer-1'],
  ['button-ghost-label', '--dsw-alias-label-primary'],
]

test('kit 的 7 个失效别名都指向宿主快照里存在的 token', () => {
  for (const [dead, live] of ALIAS_PAIRS) {
    assert.ok(snapshot.tokens[live]?.light && snapshot.tokens[live]?.dark, `替代 --dsw-alias-${dead} 的 ${live} 不在宿主 alias 快照里；${hint}`)
  }
  const leftover = ALIAS_PAIRS.map(([dead]) => `--dsw-alias-${dead}`).filter(name => kitSource.includes(name) || providerSource.includes(name))
  assert.deepEqual(leftover, [], `kit 仍在引用宿主不存在的别名：${leftover.join(', ')}；${hint}`)
})

function declarations(body) {
  const map = {}
  for (const chunk of body.split(';')) {
    const entry = chunk.trim()
    if (!entry) continue
    const colon = entry.indexOf(':')
    map[entry.slice(0, colon).trim()] = entry.slice(colon + 1).trim()
  }
  return map
}

function selectorBlock(css, selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const match = new RegExp(`(?:^|[},])\\s*${escaped}\\{([^{}]*)\\}`).exec(css)
  return match ? declarations(match[1]) : undefined
}

function rgbOf(text) {
  const value = text.trim(), hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value)
  if (hex) {
    const digits = hex[1].length === 3 ? [...hex[1]].map(digit => digit + digit).join('') : hex[1]
    return [0, 2, 4].map(index => parseInt(digits.slice(index, index + 2), 16))
  }
  const functional = /^rgba?\(([^)]+)\)$/i.exec(value)
  if (functional) return functional[1].split(/[\s,/]+/).filter(Boolean).slice(0, 3).map(Number)
  throw new Error(`无法从 ${value} 取出 RGB 分量；${hint}`)
}

function resolveColor(value, tokens) {
  let text = value.trim()
  for (let depth = 0; depth < 10; depth++) {
    const mix = /^color-mix\(\s*in srgb\s*,(.+?)\s(\d+(?:\.\d+)?)%\s*,(.+)\)$/i.exec(text)
    if (mix) {
      const weight = Number(mix[2]) / 100
      const first = resolveColor(mix[1], tokens), second = resolveColor(mix[3], tokens)
      return first.map((channel, index) => Math.round(channel * weight + second[index] * (1 - weight)))
    }
    const reference = /^var\((--[\w-]+)(?:,([\s\S]+))?\)$/.exec(text)
    if (!reference) break
    const next = tokens[reference[1]] ?? reference[2]?.trim()
    if (!next) throw new Error(`无法解析 ${text}；${hint}`)
    text = next
  }
  return rgbOf(text)
}

const linear = channel => (channel / 255 <= 0.03928 ? channel / 255 / 12.92 : ((channel / 255 + 0.055) / 1.055) ** 2.4)
const luminance = ([red, green, blue]) => 0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue)
function contrast(first, second) {
  const one = luminance(first), two = luminance(second)
  return (Math.max(one, two) + 0.05) / (Math.min(one, two) + 0.05)
}

const kitScope = selectorBlock(kitCss, '.dpk-root,.dpk-dialog,.dpk-menu')
const button = selectorBlock(kitCss, '.dpk-btn-primary')
const error = selectorBlock(kitCss, '.dpk-error')
const tokensFor = theme => ({ ...Object.fromEntries(Object.entries(snapshot.tokens).map(([name, pair]) => [name, pair[theme]])), ...kitScope })

test('主按钮与错误文字在浅色、深色下都 ≥4.5:1（不四舍五入）', () => {
  assert.ok(button && error && kitScope, `kitCss 里找不到 .dpk-btn-primary / .dpk-error / 根作用域规则；${hint}`)
  for (const theme of ['light', 'dark']) {
    const tokens = tokensFor(theme), background = resolveColor(kitScope['--dpk-bg'], tokens)
    const buttonRatio = contrast(resolveColor(button.color, tokens), resolveColor(button.background, tokens))
    assert.ok(buttonRatio >= 4.5, `主按钮（${theme}）对比度不达标：ratio=${buttonRatio.toFixed(3)} threshold=4.500，text=${button.color} bg=${button.background}；${hint}`)
    const errorRatio = contrast(resolveColor(error.color, tokens), background)
    assert.ok(errorRatio >= 4.5, `错误文字（${theme}）对比度不达标：ratio=${errorRatio.toFixed(3)} threshold=4.500，text=${error.color} bg=${kitScope['--dpk-bg']}；${hint}`)
  }
})

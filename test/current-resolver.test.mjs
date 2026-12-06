import test from 'node:test'
import assert from 'node:assert/strict'
import { resolveFocusConversationId, resolveSeatConversationId } from '../src/client/current-resolver.ts'

const BY_ID = { 'sess-a': {}, 'sess-b': {} }

const seatCases = [
  ['页签 prop 命中', { sessionList: { byId: BY_ID }, propSessionId: 'sess-a' }, 'sess-a'],
  ['prop 优先于 key', { sessionList: { byId: BY_ID }, uiCurrent: { key: 'sess-b' }, propSessionId: 'sess-a' }, 'sess-a'],
  ['无 prop 时取 uiSession key', { sessionList: { byId: BY_ID }, uiCurrent: { key: 'sess-b' } }, 'sess-b'],
  ['prop 失效时回退 key', { sessionList: { byId: BY_ID }, uiCurrent: { key: 'sess-b' }, propSessionId: 'sess-gone' }, 'sess-b'],
  ['key 失效时返回空', { sessionList: { byId: BY_ID }, uiCurrent: { key: 'sess-gone' } }, undefined],
  ['byId 为 Map', { sessionList: { byId: new Map([['sess-a', {}]]) }, propSessionId: 'sess-a' }, 'sess-a'],
  ['无 byId 时信任 prop', { sessionList: {}, propSessionId: 'sess-trust' }, 'sess-trust'],
  ['来源全空', { sessionList: { byId: BY_ID } }, undefined],
  ['空白串', { sessionList: { byId: BY_ID }, uiCurrent: { key: ' ' }, propSessionId: '' }, undefined],
]

for (const [name, inputs, expected] of seatCases) {
  test(`resolveSeatConversationId should return ${expected ?? 'undefined'} when ${name}`, () => {
    assert.equal(resolveSeatConversationId(inputs), expected)
  })
}

const focusCases = [
  ['uiSession key 命中', { sessionList: { byId: BY_ID }, uiCurrent: { key: 'sess-a' } }, 'sess-a'],
  ['key 失效时返回空', { sessionList: { byId: BY_ID }, uiCurrent: { key: 'sess-gone' } }, undefined],
  ['不含页签 prop', { sessionList: { byId: BY_ID }, propSessionId: 'sess-a' }, undefined],
  ['无 byId 时信任 key', { sessionList: {}, uiCurrent: { key: 'sess-trust' } }, 'sess-trust'],
]

for (const [name, inputs, expected] of focusCases) {
  test(`resolveFocusConversationId should return ${expected ?? 'undefined'} when ${name}`, () => {
    assert.equal(resolveFocusConversationId(inputs), expected)
  })
}

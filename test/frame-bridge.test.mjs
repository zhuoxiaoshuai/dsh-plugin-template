import test from 'node:test'
import assert from 'node:assert/strict'
import { createFrameBridge } from '../examples/communication/frame-bridge.ts'
test('frame origin, source, schema, ID and generation reject unrelated replies', async () => {
  let listener; const receiver = { addEventListener(_name, fn) { listener = fn }, removeEventListener() { listener = undefined } }
  const messages = [], frame = { postMessage(data, origin) { messages.push({ data, origin }) } }, second = { postMessage(data, origin) { messages.push({ data, origin }) } }
  const bridge = createFrameBridge(receiver, 'https://frame.example'); bridge.attach(frame)
  let published = false
  const reply = bridge.request('read', v => typeof v === 'string').then(v => { published = true; return v })
  const sent = messages[0].data, data = { type: 'reply', requestId: sent.requestId, generation: sent.generation, value: 'valid' }
  for (const event of [{ origin: 'https://other', source: frame, data }, { origin: 'https://frame.example', source: second, data }, { origin: 'https://frame.example', source: frame, data: { ...data, generation: 99 } }, { origin: 'https://frame.example', source: frame, data: { ...data, requestId: 'wrong' } }, { origin: 'https://frame.example', source: frame, data: 'bad' }]) listener(event)
  await Promise.resolve(); assert.equal(published, false)
  listener({ origin: 'https://frame.example', source: frame, data }); assert.equal(await reply, 'valid')
  const old = bridge.request('write', () => true); const rejected = assert.rejects(old, /replaced/); bridge.attach(second); await rejected
  const invalid = bridge.request('read', v => typeof v === 'string'); const current = messages.at(-1).data
  listener({ origin: 'https://frame.example', source: second, data: { ...current, type: 'reply', value: 12 } }); await assert.rejects(invalid, /Invalid/)
  await assert.rejects(bridge.request('read', () => true, { timeoutMs: 5 }), /timed out/)
  const controller = new AbortController(); const cancelled = bridge.request('write', () => true, { signal: controller.signal }); const cancelledCheck = assert.rejects(cancelled, /remote outcome/); controller.abort(); await cancelledCheck
  bridge.dispose(); bridge.dispose(); assert.equal(listener, undefined)
})

import type { SidebarClientContext, TabBodyProps } from './client.ts'
import type { ReactElement } from 'react'
export function createHostFixture() {
  const tools = new Map<string, unknown>(), skills = new Map<string, unknown>(), cleanups: (() => void)[] = []
  const registry = (entries: Map<string, unknown>) => ({ register(definition: any) {
    if (typeof definition?.name !== 'string' || entries.has(definition.name)) throw Error('Invalid or duplicate host registration')
    entries.set(definition.name, definition)
    return () => { entries.delete(definition.name) }
  } })
  const context = { effect(body: () => (() => void)) { cleanups.push(body()) }, tools: registry(tools), skills: registry(skills) }
  return { context, tools, skills, dispose() { for (const stop of cleanups.splice(0).reverse()) stop() } }
}
export function createSidebarFixture(options: { failSlot?: string; objectDisposer?: boolean; cleanupFailure?: boolean } = {}) {
  const registrations = new Map<string, { options: Record<string, unknown>; render: (props: TabBodyProps) => ReactElement | null }>()
  const tabs = new Map<string, Record<string, unknown>>(), cleanups: (() => void)[] = [], events: string[] = []
  let snapshot: unknown = { byId: { 'session-a': {}, 'session-b': {} } }
  let uiSnapshot: { key?: string } = { key: 'session-b' }
  const listeners = new Set<() => void>()
  const context: SidebarClientContext = {
    effect(body) { cleanups.push(body()); return undefined },
    sessions: { list: { getSnapshot: () => snapshot, subscribe(fn) { listeners.add(fn); return () => { listeners.delete(fn) } } } },
    uiSession: { adapter: { current: { getSnapshot: () => uiSnapshot, subscribe(fn) { listeners.add(fn); return () => { listeners.delete(fn) } } } } },
    sidebarRight: { openTab(kind) { events.push(`open:${kind}`) } },
    sidebarRightTabs: { register(definition) {
      const id = String(definition.id); if (tabs.has(id)) throw new Error('Duplicate tab')
      tabs.set(id, definition)
      const dispose = () => { tabs.delete(id); events.push(`dispose-tab:${id}`) }
      return options.objectDisposer ? { dispose } : dispose
    } },
    slots: {
      inject(name, effect) { if (options.failSlot === name) throw new Error(`Unavailable ${name}`); return effect() },
      register(definition, render) {
        const id = `${definition.name}:${definition.key ?? definition.id}`
        if (registrations.has(id)) throw new Error('Duplicate seat')
        registrations.set(id, { options: definition, render })
        return () => { registrations.delete(id); events.push(`dispose-slot:${id}`); if (options.cleanupFailure) throw new Error('cleanup failure') }
      },
    },
  }
  return { context, registrations, tabs, events, listeners,
    setSnapshot(value: unknown) { snapshot = value; listeners.forEach(fn => fn()) },
    setUiSnapshot(value: { key?: string }) { uiSnapshot = value; listeners.forEach(fn => fn()) },
    dispose() { cleanups.splice(0).reverse().forEach(fn => fn()) },
  }
}

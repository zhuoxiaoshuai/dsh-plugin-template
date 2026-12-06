import { createElement as h, useEffect, useRef, useSyncExternalStore, type ComponentType, type ReactElement } from 'react'
import { cleanupStack } from './lifecycle.ts'
import { getUiSession, resolveSeatConversationId, type UiCurrentSnapshot } from './current-resolver.ts'
export { getUiSession, resolveSeatConversationId, resolveFocusConversationId } from './current-resolver.ts'
export { pluginVersion } from './plugin-version.ts'
export type { UiCurrentFeed, UiCurrentSnapshot, SeatIdInputs, FocusIdInputs } from './current-resolver.ts'
export { cleanupStack } from './lifecycle.ts'

export interface PluginPageContext {
  conversationId: string
  tabId: string
  signal: AbortSignal
  visible: boolean | undefined
  navigation: { params?: unknown; revision?: number } | undefined
  /** The sidebar's presentation, absent when the host is too old to report it. */
  sidebar: { expanded: boolean; fullscreen: boolean } | undefined
  actions: {
    close?: () => void
    openTab?: (kind: string, options?: Record<string, unknown>) => void
    openResource?: (address: string, options?: Record<string, unknown>) => void
    bindCommands?: (commands: { refresh?: () => void }) => () => void
  } | undefined
}
export interface SidebarPresentation {
  readonly expanded: boolean
  readonly fullscreen: boolean
}
export interface TabBodyProps {
  sessionId: string
  useTabInfo: () => { tab: {
    id: string; signal: AbortSignal; visible?: boolean
    navigation?: PluginPageContext['navigation']; actions?: PluginPageContext['actions']
  }; sidebar?: SidebarPresentation }
}
export interface SidebarClientContext {
  slots: {
    inject(name: string, effect: () => (() => void)): () => void
    register(options: Record<string, unknown>, component: (props: TabBodyProps) => ReactElement | null): () => void
  }
  sessions: { list: { subscribe(fn: () => void): () => void; getSnapshot(): unknown } }
  uiSession: { adapter: { current: { subscribe(fn: () => void): () => void; getSnapshot(): UiCurrentSnapshot } } }
  sidebarRightTabs: { register(options: Record<string, unknown>): (() => void) | { dispose(): void } }
  sidebarRight: { openTab(kind: string, options?: Record<string, unknown>): void; toggleFullscreen?: () => void }
  effect(body: () => (() => void), label: string): unknown
}
export interface SidebarPageDefinition {
  pluginId: string; tabId: string; label: string; description: string
  icon: ComponentType<{ size?: number; className?: string }>
  page: ComponentType<PluginPageContext>
  order?: number; entry?: boolean
  /**
   * Presentation the page asks for on open. `fullscreen` attempts one switch
   * through the sidebar's display-mode command and then leaves the user in
   * charge; the host exposes no read of the current mode to the command path,
   * so the attempt is keyed off the tab body's reported presentation.
   */
  presentation?: 'pane' | 'fullscreen'
  onError?: (error: unknown) => void
}
const EMPTY_UI_SNAPSHOT: UiCurrentSnapshot = Object.freeze({})
const noop = () => {}

export function registerSidebarPage(rawContext: unknown, definition: SidebarPageDefinition): void {
  const context = rawContext as SidebarClientContext
  if (!definition.tabId || !definition.pluginId) throw new Error('Plugin and tab identities are required')
  context.effect(() => {
    const resources = cleanupStack(definition.onError)
    try {
      const uiCurrent = getUiSession(context)?.adapter.current
      function NativeSidebarBody(props: TabBodyProps): ReactElement {
        const { tab, sidebar } = props.useTabInfo()
        const sessions = useSyncExternalStore(
          fn => context.sessions.list.subscribe(fn), () => context.sessions.list.getSnapshot(), () => context.sessions.list.getSnapshot(),
        )
        const uiSnapshot = useSyncExternalStore(
          fn => uiCurrent?.subscribe(fn) ?? noop, () => uiCurrent?.getSnapshot() ?? EMPTY_UI_SNAPSHOT, () => uiCurrent?.getSnapshot() ?? EMPTY_UI_SNAPSHOT,
        )
        const switched = useRef(false)
        useEffect(() => {
          if (switched.current || definition.presentation !== 'fullscreen' || sidebar === undefined) return
          switched.current = true
          if (sidebar.fullscreen) return
          try { context.sidebarRight.toggleFullscreen?.() }
          catch (error) { (definition.onError ?? console.error)(error) }
        }, [definition, sidebar])
        const conversationId = resolveSeatConversationId({ sessionList: sessions, uiCurrent: uiSnapshot, propSessionId: props.sessionId })
        if (!conversationId) return h('div', { role: 'status', style: { padding: 16, color: 'var(--dsw-alias-label-secondary, inherit)' } }, '请先选择或开始一个 DSH 对话')
        return h(definition.page, {
          conversationId, tabId: tab.id, signal: tab.signal,
          visible: typeof tab.visible === 'boolean' ? tab.visible : undefined,
          navigation: tab.navigation, actions: tab.actions, sidebar,
        })
      }
      const open = () => {
        try { context.sidebarRight.openTab(definition.tabId, { revealIfOpened: true }) }
        catch (error) { (definition.onError ?? console.error)(error) }
      }
      const registration = context.sidebarRightTabs.register({
        id: definition.tabId, kind: definition.tabId, title: () => definition.label,
        guide: [{ order: definition.order ?? 99, title: () => definition.label, description: () => definition.description, icon: definition.icon }],
      })
      resources.add(typeof registration === 'function' ? registration : () => registration.dispose())
      resources.add(context.slots.inject('sidebar.right.pane.tab', () => context.slots.register(
        { name: 'sidebar.right.pane.tab', key: definition.tabId }, props => h(NativeSidebarBody, props),
      )))
      if (definition.entry !== false) resources.add(context.slots.inject('conversation.input.left', () => context.slots.register({
        name: 'conversation.input.left', id: `${definition.pluginId}:${definition.tabId}:entry`, order: definition.order ?? 99,
      }, () => h('button', {
        type: 'button', title: definition.label, 'aria-label': definition.label, onClick: open,
        style: { display: 'inline-flex', alignItems: 'center', gap: 6, height: 30, padding: '0 10px', border: 0, borderRadius: 8, background: 'transparent', color: 'inherit', font: 'inherit', cursor: 'pointer', flexShrink: 0 },
      }, h(definition.icon, { size: 16 }), h('span', {}, definition.label)))))
      return resources.dispose
    } catch (error) { resources.dispose(); throw error }
  }, `${definition.pluginId}: sidebar page`)
}

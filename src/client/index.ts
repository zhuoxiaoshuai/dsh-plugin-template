import { createElement as h, type ReactElement } from 'react'
import { registerSidebarPage } from 'dsh-plugin-kit/client'
import { PLUGIN_ID, TAB_ID, TAB_LABEL, TAB_GUIDE_ORDER } from '../identity.ts'
import { BlankPage } from './page.ts'
export const name = PLUGIN_ID
export const inject = ['slots', 'sessions', 'uiSession', 'sidebarRightTabs', 'sidebarRight']
function PageGlyph({ size = 16, className }: { size?: number; className?: string }): ReactElement {
  return h('svg', { width: size, height: size, viewBox: '0 0 16 16', fill: 'none', className, 'aria-hidden': true }, h('rect', { x: 2.5, y: 2.5, width: 11, height: 11, rx: 1.5, stroke: 'currentColor', strokeWidth: 1.2 }))
}
export function apply(ctx: unknown): void {
  registerSidebarPage(ctx, { pluginId: PLUGIN_ID, tabId: TAB_ID, label: TAB_LABEL, description: '空白页', order: TAB_GUIDE_ORDER, icon: PageGlyph, page: BlankPage })
}

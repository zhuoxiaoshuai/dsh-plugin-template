import { createElement as h } from 'react'
import { registerSidebarPage } from 'dsh-plugin-kit/client'
import { PLUGIN_ID, TAB_ID, TAB_LABEL } from '../identity.ts'
import { {{PAGE}} } from './page.{{EXT}}'
export const name = PLUGIN_ID
export const inject = ['slots', 'sessions', 'uiSession', 'sidebarRightTabs', 'sidebarRight']
const icon = ({ size = 16 }: { size?: number }) => h('svg', { width: size, height: size, viewBox: '0 0 16 16', 'aria-hidden': true }, h('rect', { x: 2, y: 2, width: 12, height: 12, rx: 2, fill: 'none', stroke: 'currentColor' }))
export function apply(ctx: unknown) { registerSidebarPage(ctx, { pluginId: PLUGIN_ID, tabId: TAB_ID, label: TAB_LABEL, description: TAB_LABEL, icon, page: {{PAGE}} }) }

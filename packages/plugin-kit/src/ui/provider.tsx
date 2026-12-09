import { createContext, useContext, useLayoutEffect, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { useKitStyles } from '../ui-style.ts'
export type UiTokens = Partial<Record<'--dpk-bg' | '--dpk-fg' | '--dpk-muted' | '--dpk-line' | '--dpk-accent', string>>
export interface PluginUiProviderProps { children: ReactNode; tokens?: UiTokens; density?: 'normal' | 'compact'; ownerDocument?: Document }
const UiContext = createContext<Omit<PluginUiProviderProps, 'children'>>({})
export const OverlayOwnerContext = createContext<string | undefined>(undefined)
function tokenStyle(tokens?: UiTokens): CSSProperties {
  const values: Record<string, string> = { ...tokens }
  const aliases: Record<string, string[]> = {
    '--dpk-bg': ['--dsw-alias-bg-layer-1', '--dsw-alias-bg-layer-2', '--dsw-alias-menu-bg', '--dsw-alias-modal-bg', '--dsw-alias-input-bg'],
    '--dpk-fg': ['--dsw-alias-label-primary', '--dsw-alias-button-ghost-label', '--dsw-alias-input-label'],
    '--dpk-muted': ['--dsw-alias-label-secondary', '--dsw-alias-label-tertiary'],
    '--dpk-line': ['--dsw-alias-border-l1', '--dsw-alias-border-l2', '--dsw-alias-border-l3', '--dsw-alias-border-l4', '--dsw-alias-input-border'],
    '--dpk-accent': ['--dsw-alias-brand-primary', '--dsw-alias-button-primary-fill'],
  }
  for (const [token, names] of Object.entries(aliases)) if (values[token]) names.forEach(name => { values[name] = values[token] })
  return values as CSSProperties
}
export function PluginUiProvider({ children, ...value }: PluginUiProviderProps) {
  useKitStyles(value.ownerDocument)
  return <UiContext.Provider value={value}><div data-dpk-theme data-density={value.density} style={tokenStyle(value.tokens)}>{children}</div></UiContext.Provider>
}
export function useUi() { return useContext(UiContext) }
export function useOverlayOwner() { return useContext(OverlayOwnerContext) }
export const themeProperties = ['--dpk-bg', '--dpk-fg', '--dpk-muted', '--dpk-line', '--dpk-accent', '--dsw-alias-bg-layer-1', '--dsw-alias-bg-layer-2', '--dsw-alias-menu-bg', '--dsw-alias-modal-bg', '--dsw-alias-input-bg', '--dsw-alias-label-primary', '--dsw-alias-label-secondary', '--dsw-alias-label-tertiary', '--dsw-alias-button-ghost-label', '--dsw-alias-input-label', '--dsw-alias-border-l1', '--dsw-alias-border-l2', '--dsw-alias-border-l3', '--dsw-alias-border-l4', '--dsw-alias-label-error', '--dsw-alias-brand-primary', '--dsw-alias-button-primary-fill', '--dsw-alias-input-border'] as const
export function anchorTokens(anchor: HTMLElement | null): CSSProperties {
  if (!anchor) return {}
  const view = anchor.ownerDocument.defaultView
  if (!view) return {}
  const computed = view.getComputedStyle(anchor), style: Record<string, string> = {}
  for (const key of themeProperties) { const value = computed.getPropertyValue(key).trim(); if (value) style[key] = value }
  style.colorScheme = computed.colorScheme
  return style as CSSProperties
}
export function usePortalTheme(anchor: RefObject<HTMLElement | null>, active: boolean) {
  const ui = useUi(), [style, setStyle] = useState<CSSProperties>({})
  useLayoutEffect(() => {
    if (!active || !anchor.current) return
    const update = () => setStyle({ ...anchorTokens(anchor.current), ...tokenStyle(ui.tokens) })
    update()
    const doc = anchor.current.ownerDocument, Observer = doc.defaultView?.MutationObserver
    const observer = Observer ? new Observer(update) : undefined
    const roots = new Set<Element>([doc.documentElement, doc.body])
    for (let node: Element | null = anchor.current; node; node = node.parentElement) roots.add(node)
    roots.forEach(node => observer?.observe(node, { attributes: true, attributeFilter: ['style', 'class', 'data-theme', 'data-ds-dark-theme'] }))
    return () => observer?.disconnect()
  }, [active, anchor, ui.tokens])
  return { style, document: ui.ownerDocument ?? anchor.current?.ownerDocument ?? (typeof document === 'undefined' ? undefined : document), density: ui.density }
}

import type { CSSProperties } from 'react'
import { createElement, useEffect, useId, useLayoutEffect, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactElement, type ReactNode, Component } from 'react'
import { Button as HostButton, Input as HostInput, Tooltip as HostTooltip, Menu as HostMenu } from '../primitives.tsx'
import { useKitStyles } from '../../ui-style.ts'
import { ErrorPanel } from './feedback.tsx'
import { useUi, usePortalTheme, useOverlayOwner } from '../provider.tsx'
export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> { variant?: 'primary' | 'ghost' | 'outline' | 'toolbar'; size?: 'md' | 'sm'; icon?: ReactNode }
export function Button(props: ButtonProps) { useKitStyles(); return <HostButton {...props} /> }
export function Input(props: InputHTMLAttributes<HTMLInputElement>) { return <HostInput {...props} /> }
export function Checkbox({ label, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: ReactNode }) { return <label className="dpk-check"><input {...props} type="checkbox" />{label}</label> }
export function Tooltip({ label, children }: { label: string; children: ReactElement }) { return <HostTooltip label={label} side="top">{children}</HostTooltip> }

export class PageErrorBoundary extends Component<{ children: ReactNode; onError?: (error: Error) => void }, { error?: Error }> {
  state: { error?: Error } = {}
  static getDerivedStateFromError(error: Error) { return { error } }
  componentDidCatch(error: Error) { this.props.onError?.(error) }
  render() { return this.state.error ? <ErrorPanel message="页面未能显示。" detail={this.state.error.message} /> : this.props.children }
}
export function PageShell({ title, description, toolbar, status, children }: { title: string; description?: string; toolbar?: ReactNode; status?: ReactNode; children: ReactNode }) {
  useKitStyles()
  const ui = useUi()
  return <section className="dpk-root" style={ui.tokens as CSSProperties} data-density={ui.density}><header className="dpk-heading"><h2>{title}</h2>{description && <div className="dpk-muted">{description}</div>}{toolbar}</header>{status && <div className="dpk-state-region">{status}</div>}<div className="dpk-content"><PageErrorBoundary>{children}</PageErrorBoundary></div></section>
}
export interface Action { id: string; label: string; onClick?(): void; disabled?: boolean; disabledReason?: string; danger?: boolean; icon?: ReactNode; submenu?: readonly Action[]; type?: 'separator' | 'label' }
export function ActionMenu({ label = '更多操作', actions }: { label?: string; actions: readonly Action[] }) {
  useKitStyles()
  const [open, setOpen] = useState(false), anchor = useRef<HTMLSpanElement>(null), id = useId().replaceAll(':', '')
  const portal = usePortalTheme(anchor, open), owner = useOverlayOwner(), className = `dpk-menu-${id}`
  const markMenu = (target: EventTarget | null) => {
    const menu = (target as HTMLElement | null)?.closest<HTMLElement>('[role="menu"]')
    if (!menu || anchor.current?.contains(menu)) return
    menu.dataset.dpkOwner = owner ?? ''; menu.dataset.dpkMenu = id; menu.classList.add('dpk-menu')
    Object.entries(portal.style).forEach(([key,value]) => menu.style.setProperty(key.replace(/[A-Z]/g, letter => '-' + letter.toLowerCase()), String(value)))
  }
  useLayoutEffect(() => {
    if (!open || !portal.document) return
    const apply = () => portal.document!.querySelectorAll<HTMLElement>('[data-dpk-menu-content="' + id + '"]').forEach(markMenu)
    apply(); const observer = new MutationObserver(apply); observer.observe(portal.document.body, { childList: true, subtree: true })
    return () => observer.disconnect()
  }, [open, portal.document, portal.style, owner, id])
  const items = (list: readonly Action[]): any[] => list.map(a => a.type === 'separator' ? { type: 'separator', id: a.id } : a.type === 'label' ? { type: 'label', id: a.id, text: a.label } : { id: a.id, label: <span data-dpk-menu-content={id}>{a.disabledReason ? a.label + "（" + a.disabledReason + "）" : a.label}</span>, disabled: a.disabled, danger: a.danger, icon: a.icon, submenu: a.submenu ? items(a.submenu) : undefined })
  const find = (list: readonly Action[], id: string): Action | undefined => { for (const item of list) { if (item.id === id) return item; const child = item.submenu && find(item.submenu, id); if (child) return child } }
  return <span ref={anchor} onFocusCapture={e => markMenu(e.target)} onPointerOver={e => markMenu(e.target)}><HostMenu open={open} portal autoFocus className={`dpk-menu ${className}`} anchor={<Button aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>{label}</Button>}
    items={items(actions)} onClose={() => setOpen(false)} onSelect={(id: string) => { const action = find(actions, id); setOpen(false); if (action && !action.disabled) action.onClick?.() }} /></span>
}
export function Toolbar({ primary, secondary = [], children }: { primary?: Action; secondary?: readonly Action[]; children?: ReactNode }) {
  return <div className="dpk-toolbar"><div className="dpk-toolbar-main">{children}{primary && <Tooltip label={primary.disabledReason ?? primary.label}><span><Button variant="primary" disabled={primary.disabled} onClick={primary.onClick}>{primary.label}</Button></span></Tooltip>}</div>{secondary.length > 0 && <ActionMenu actions={secondary} />}</div>
}
export function FormField({ label, required, description, error, children, htmlFor }: { label: string; required?: boolean; description?: string; error?: string; children: ReactElement<{ id?: string }>; htmlFor?: string }) {
  const id = useId(), inputId = htmlFor ?? children.props.id ?? `${id}-input`
  return <div className="dpk-field"><label htmlFor={inputId}>{label}{required ? ' *' : ''}</label>{createElement(children.type, { ...children.props, id: inputId, required, 'aria-invalid': !!error, 'aria-describedby': `${id}-help` })}<div id={`${id}-help`} className={error ? 'dpk-error' : 'dpk-muted'}>{error ?? description}</div></div>
}

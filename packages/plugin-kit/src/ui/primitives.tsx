/**

 * Kit-owned UI primitives. DSH 0.2.3 ships no public component package, so the

 * kit renders its own controls with the same DPk styles and semantics the

 * acceptance suites already exercise (dialog roles, menu keyboard ownership).

 */

import { createPortal } from 'react-dom'

import { useEffect, useLayoutEffect, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactElement, type ReactNode } from 'react'

import { useKitStyles } from '../ui-style.ts'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {

  variant?: 'primary' | 'ghost' | 'outline' | 'toolbar'

  size?: 'md' | 'sm'

  icon?: ReactNode

}

export function Button({ variant = 'ghost', size = 'md', icon, className, children, ...props }: ButtonProps) {

  useKitStyles()

  return <button {...props} className={['dpk-btn', 'dpk-btn-' + variant, 'dpk-btn-' + size, className].filter(Boolean).join(' ')}>{icon}{children}</button>

}

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {

  useKitStyles()

  return <input {...props} className={['dpk-input', className].filter(Boolean).join(' ')} />

}

export function Tooltip({ label, children, side = 'top' }: { label: ReactNode; children: ReactElement; side?: 'top' | 'bottom' }) {

  return <span className="dpk-tooltip" data-side={side}>{children}<span role="tooltip" className="dpk-tooltip-bubble">{label}</span></span>

}

export type MenuEntry = {

  id: string

  label?: ReactNode

  disabled?: boolean

  danger?: boolean

  icon?: ReactNode

  submenu?: readonly MenuEntry[]

  type?: 'separator' | 'label'

  text?: string

}

export interface MenuProps {

  open: boolean

  anchor: ReactElement

  items: readonly MenuEntry[]

  onSelect(id: string): void

  onClose(): void

  portal?: boolean

  autoFocus?: boolean

  className?: string

}

function enabled(items: readonly MenuEntry[]): number[] {

  return items.map((item, index) => item.type === 'separator' || item.type === 'label' || item.disabled ? -1 : index).filter(index => index >= 0)

}

export function Menu({ open, anchor, items, onSelect, onClose, portal = true, autoFocus = false, className }: MenuProps) {

  useKitStyles()

  const wrap = useRef<HTMLSpanElement>(null), panel = useRef<HTMLDivElement>(null)

  const [position, setPosition] = useState<{ left: number; top: number }>(), [active, setActive] = useState(-1)

  const [submenu, setSubmenu] = useState<{ index: number; left: number; top: number }>()

  const ownerDocument = wrap.current?.ownerDocument ?? (typeof document === 'undefined' ? undefined : document)

  const previousFocus = useRef<HTMLElement | null>(null), restoreFocus = useRef(false)

  useEffect(() => {

    if (!open) return

    previousFocus.current = ownerDocument?.activeElement as HTMLElement | null

    return () => {

      const active = ownerDocument?.activeElement

      if (restoreFocus.current && previousFocus.current?.isConnected && (!active || active === ownerDocument?.body)) previousFocus.current.focus()

      restoreFocus.current = false

    }

  }, [open, ownerDocument])

  useLayoutEffect(() => {

    if (!open) { setPosition(undefined); setActive(autoFocus ? enabled(items)[0] ?? -1 : -1); setSubmenu(undefined); return }

    const place = () => {

      const box = wrap.current?.getBoundingClientRect(); if (!box) return

      const height = panel.current?.offsetHeight ?? 0, width = panel.current?.offsetWidth ?? 180, below = window.innerHeight - box.bottom - 8

      const top = below >= Math.min(height, 200) || box.top < height + 8 ? box.bottom + 4 : Math.max(8, box.top - height - 4)

      setPosition({ left: Math.max(8, Math.min(box.left, window.innerWidth - width - 8)), top })

    }

    place()

    const view = wrap.current?.ownerDocument.defaultView

    view?.addEventListener('resize', place); view?.addEventListener('scroll', place, true)

    return () => { view?.removeEventListener('resize', place); view?.removeEventListener('scroll', place, true) }

  }, [open, items, autoFocus])

  useEffect(() => {

    if (!open || !position || !autoFocus) return

    const first = enabled(items)[0]

    if (first !== undefined) panel.current?.querySelector<HTMLElement>('[data-index="' + first + '"]')?.focus()

  }, [open, position, autoFocus, items])

  useEffect(() => {

    if (!open) return

    const move = (delta: number) => {

      const ids = enabled(items); if (!ids.length) return

      const at = ids.indexOf(active), next = ids[(at + delta + ids.length) % ids.length]

      setActive(next); panel.current?.querySelector<HTMLElement>('[data-index="' + next + '"]')?.focus()

    }

    const key = (event: KeyboardEvent) => {

      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setSubmenu(undefined); restoreFocus.current = true; onClose(); return }

      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); move(event.key === 'ArrowDown' ? 1 : -1); return }

      if (event.key === 'Enter' && active >= 0) {

        event.preventDefault()

        const item = items[active]

        if (item?.submenu && !item.disabled) openSubmenu(active)

        else if (item && item.type !== 'separator' && item.type !== 'label' && !item.disabled) { onSelect(item.id); onClose() }

        return

      }

      if (event.key === 'Tab') onClose()

    }

    const down = (event: PointerEvent) => {

      const target = event.target as Node | null

      if (target && (wrap.current?.contains(target) || panel.current?.contains(target) || (target as HTMLElement).closest?.('.dpk-menu'))) return

      restoreFocus.current = true

      onClose()

    }

    ownerDocument?.addEventListener('keydown', key, true)

    ownerDocument?.addEventListener('pointerdown', down, true)

    return () => { ownerDocument?.removeEventListener('keydown', key, true); ownerDocument?.removeEventListener('pointerdown', down, true) }

  }, [open, items, active, submenu, onSelect, onClose, ownerDocument])

  if (!ownerDocument) return <span className="dpk-menu-anchor" ref={wrap}>{anchor}</span>

  const openSubmenu = (index: number, rect?: DOMRect) => {

    const box = rect ?? panel.current?.querySelector<HTMLElement>('[data-index="' + index + '"]')?.getBoundingClientRect()

    if (!box) return

    setSubmenu({ index, left: Math.min(box.right + 4, (ownerDocument.defaultView?.innerWidth ?? 0) - 196), top: Math.max(8, box.top) })

  }

  const choose = (item: MenuEntry) => {

    if (item.disabled || item.type === 'separator' || item.type === 'label') return

    onSelect(item.id); onClose()

  }

  const render = (list: readonly MenuEntry[], depth: number) => list.map((item, index) => {

    if (item.type === 'separator') return <div key={item.id} role="separator" className="dpk-menu-separator" />

    if (item.type === 'label') return <div key={item.id} className="dpk-menu-label">{item.text ?? item.label}</div>

    return <button key={item.id} type="button" role="menuitem" data-index={index} disabled={item.disabled} data-danger={item.danger || undefined}

      data-has-submenu={item.submenu ? true : undefined} data-active={active === index || undefined} className="dpk-menu-item"

      onFocus={() => { setActive(index); if (item.submenu && !item.disabled && !submenu) openSubmenu(index) }}

      onPointerEnter={event => { setActive(index); if (item.submenu && !item.disabled) openSubmenu(index, event.currentTarget.getBoundingClientRect()); else if (submenu && submenu.index !== index && depth === 0) setSubmenu(undefined) }}

      onClick={event => item.submenu ? openSubmenu(index, event.currentTarget.getBoundingClientRect()) : choose(item)}>

      {item.icon}{item.label}{item.submenu ? <span aria-hidden="true" style={{ marginLeft: 'auto' }}>›</span> : null}

    </button>

  })

  const panelStyle = { left: position?.left ?? 0, top: position?.top ?? 0, visibility: position ? 'visible' as const : 'hidden' as const }

  const root = <div ref={panel} role="menu" tabIndex={-1} className={['dpk-menu', className].filter(Boolean).join(' ')} style={panelStyle}>{render(items, 0)}</div>

  return <><span className="dpk-menu-anchor" ref={wrap}>{anchor}</span>{open && (portal ? createPortal(root, ownerDocument.body) : root)}

    {open && submenu && (() => {

      const parent = items[submenu.index], child = parent?.submenu

      if (!child) return null

      const sub = <div role="menu" className="dpk-menu dpk-menu-sub" style={{ left: submenu.left, top: submenu.top }}>{render(child, 1)}</div>

      return portal ? createPortal(sub, ownerDocument.body) : sub

    })()}

  </>

}

export interface ModalProps {

  open: boolean

  title: string

  className?: string

  onClose(): void

  children?: ReactNode

  ownerDocument?: Document

}

export function Modal({ open, title, className, onClose, children, ownerDocument }: ModalProps) {

  useKitStyles(ownerDocument)

  const doc = ownerDocument ?? (typeof document === 'undefined' ? undefined : document)

  useEffect(() => {

    if (!open || !doc) return

    const previous = doc.body.style.overflow

    doc.body.style.overflow = 'hidden'

    return () => { doc.body.style.overflow = previous }

  }, [open, doc])

  if (!open || !doc) return null

  return createPortal(<div className="dpk-modal-root" role="presentation">

    <div className="dpk-modal-mask" aria-hidden="true" onClick={() => onClose()} />

    <div role="dialog" aria-label={title} className={['dpk-modal', className].filter(Boolean).join(' ')}>{children}</div>

  </div>, doc.body)

}

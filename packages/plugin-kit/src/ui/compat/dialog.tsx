import { Component, createElement, useEffect, useId, useLayoutEffect, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactElement, type ReactNode } from 'react'
import { Modal } from '../primitives.tsx'
import { useKitStyles } from '../../ui-style.ts'
import { Button } from '../components/basics.tsx'
import { ErrorPanel } from '../components/feedback.tsx'
import { OverlayOwnerContext, usePortalTheme } from '../provider.tsx'
export interface DialogProps { open: boolean; title: string; children?: ReactNode; footer?: ReactNode; onClose(): void; busy?: boolean; allowCloseWhileBusy?: boolean; closeOnEscape?: boolean; closeOnBackdrop?: boolean; initialFocus?: { current: HTMLElement | null } }
export function Dialog({ open, title, children, footer, onClose, busy = false, allowCloseWhileBusy = false, closeOnEscape = true, closeOnBackdrop = true, initialFocus }: DialogProps) {
  useKitStyles()
  const content = useRef<HTMLDivElement>(null), composing = useRef(false), pressedMask = useRef(false)
  const anchor = useRef<HTMLSpanElement>(null), owner = useId(), portal = usePortalTheme(anchor, open)
  const canClose = !busy || allowCloseWhileBusy
  const close = () => { if (canClose && !composing.current) onClose() }
  // The kit owns modal layering now; keyboard, focus and backdrop guards stay local.
  useLayoutEffect(() => {
    if (!open || !content.current) return
    const previous = content.current.ownerDocument.activeElement as HTMLElement | null
    const first = initialFocus?.current ?? content.current.querySelector<HTMLElement>('[data-modal-autofocus],input:not(:disabled),button:not(:disabled),textarea:not(:disabled)')
    if (!content.current.contains(content.current.ownerDocument.activeElement)) first?.focus()
    const closingContent = content.current
    return () => { queueMicrotask(() => {
      const doc = previous?.ownerDocument, active = doc?.activeElement
      // A newly opened dialog or an explicit user focus change owns its focus.
      if (previous?.isConnected && active !== previous && (active === doc?.body || !active?.isConnected || closingContent.contains(active))) previous.focus()
    }) }
  }, [open])
  return <><span ref={anchor} hidden /><OverlayOwnerContext.Provider value={owner}><Modal open={open} title={title} className="dpk-modal" ownerDocument={portal.document} onClose={() => { if (pressedMask.current && closeOnBackdrop) close() }}>
    <div ref={content} className="dpk-dialog" data-dpk-dialog={owner} style={portal.style} aria-busy={busy} onCompositionStart={() => { composing.current = true }} onCompositionEnd={() => { composing.current = false }}
      onKeyDownCapture={event => {
        if (event.defaultPrevented) return
        const target = event.target as HTMLElement
        if (target.closest('[data-dpk-dialog]') && target.closest('[data-dpk-dialog]') !== content.current) return
        if (target.closest('[data-dpk-owner]')?.getAttribute('data-dpk-owner') === owner && !content.current?.contains(target)) return
        if (event.nativeEvent.isComposing || composing.current) { if (event.key === 'Enter' || event.key === 'Escape') event.stopPropagation(); return }
        if (event.key === 'Escape') {
          if (content.current?.ownerDocument.querySelector(`[data-dpk-owner="${owner}"] [role="menu"], [role="menu"][data-dpk-owner="${owner}"], [data-dpk-owner="${owner}"][data-dpk-popup]`)) return
          event.preventDefault(); event.stopPropagation(); if (closeOnEscape) close()
        }
        if (event.key === 'Tab') {
          const doc = content.current!.ownerDocument
          const items = [...content.current!.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),textarea:not(:disabled),select:not(:disabled),a[href],[tabindex="0"]')].filter(x => x.getClientRects().length > 0 && !x.closest('[hidden],[inert]'))
          const first = items[0], last = items.at(-1)
          if (event.shiftKey && doc.activeElement === first) { event.preventDefault(); event.stopPropagation(); last?.focus() }
          else if (!event.shiftKey && doc.activeElement === last) { event.preventDefault(); event.stopPropagation(); first?.focus() }
        }
      }}>
      <div className="dpk-toolbar"><h2 style={{ flex: 1 }}>{title}</h2><Button aria-label="关闭弹窗" disabled={!canClose} onClick={close}>关闭</Button></div>{children}{footer && <div className="dpk-dialog-footer">{footer}</div>}
    </div><BackdropGuard content={content} open={open} onValidClick={() => { if (closeOnBackdrop) close() }} pressed={pressedMask} />
  </Modal></OverlayOwnerContext.Provider></>
}
function BackdropGuard({ content, open, onValidClick, pressed }: { content: { current: HTMLDivElement | null }; open: boolean; onValidClick(): void; pressed: { current: boolean } }) {
  const close = useRef(onValidClick); close.current = onValidClick
  useEffect(() => {
    if (!open || !content.current) return
    const dialog = content.current.closest('[role="dialog"]'), root = dialog?.parentElement
    if (!root || root.getAttribute('role') !== 'presentation' || root.children.length !== 2) return
    const mask = [...root.children].find(x => x !== dialog && x.getAttribute('aria-hidden') === 'true')
    if (!mask) return
    const down = (event: PointerEvent) => { pressed.current = event.target === mask }
    const click = (event: MouseEvent) => { if (event.target === mask) { event.stopPropagation(); if (pressed.current) close.current() }; pressed.current = false }
    root.addEventListener('pointerdown', down as EventListener, true)
    root.addEventListener('click', click as EventListener, true)
    return () => { root.removeEventListener('pointerdown', down as EventListener, true); root.removeEventListener('click', click as EventListener, true) }
  }, [open, content, pressed])
  return null
}

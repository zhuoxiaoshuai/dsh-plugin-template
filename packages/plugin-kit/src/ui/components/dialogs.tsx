import { Component, createElement, useEffect, useId, useLayoutEffect, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactElement, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useKitStyles } from '../../ui-style.ts'
import { Button } from './basics.tsx'
import { ErrorPanel } from './feedback.tsx'
import { Dialog, type DialogProps } from '../compat/dialog.tsx'
export { Dialog } from '../compat/dialog.tsx'
export type { DialogProps } from '../compat/dialog.tsx'
export interface FormDialogProps<T> extends Omit<DialogProps, 'children' | 'footer' | 'busy'> {
  value: T; onChange(value: NoInfer<T>): void; validate?(value: NoInfer<T>): Record<string, string>; onSubmit(value: NoInfer<T>): Promise<void>
  children: (input: { value: T; onChange(value: T): void; errors: Record<string, string>; busy: boolean }) => ReactNode
  submitLabel?: string; identity?: string; closeOnSuccess?: boolean; snapshot?: (value: T) => T
}
export function FormDialog<T>(props: FormDialogProps<T>) { return <FormDialogBody key={String(props.open) + ':' + (props.identity ?? '')} {...props} /> }
function FormDialogBody<T>({ value, onChange, validate, onSubmit, children, submitLabel = '保存', identity: _identity, closeOnSuccess = true, snapshot = structuredClone, ...dialog }: FormDialogProps<T>) {
  const [errors, setErrors] = useState<Record<string, string>>({}), [busy, setBusy] = useState(false), [failure, setFailure] = useState('')
  const lock = useRef(false), mounted = useRef(true), epoch = useRef(0)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; epoch.current++ } }, [])
  useEffect(() => { if (!dialog.open) { epoch.current++; setErrors({}); setFailure('') } }, [dialog.open])
  const submit = async () => {
    if (lock.current) return
    const submittedValue = snapshot(value)
    const checked = validate?.(submittedValue) ?? {}; setErrors(checked)
    if (Object.keys(checked).length) return
    lock.current = true; setBusy(true); setFailure(''); const own = epoch.current
    try { await onSubmit(submittedValue); if (closeOnSuccess && mounted.current && own === epoch.current) dialog.onClose() }
    catch (error) { if (mounted.current && own === epoch.current) setFailure(error instanceof Error ? error.message : '提交未完成。') }
    finally { lock.current = false; if (mounted.current) setBusy(false) }
  }
  return <Dialog {...dialog} busy={busy} footer={<><Button disabled={busy} onClick={dialog.onClose}>取消</Button><Button variant="primary" disabled={busy} onClick={() => { void submit() }}>{busy ? '提交中…' : submitLabel}</Button></>}>
    <form onSubmit={e => { e.preventDefault(); void submit() }} onKeyDown={e => { if (e.nativeEvent.isComposing && e.key === 'Enter') e.preventDefault() }}>{children({ value, onChange, errors, busy })}<button type="submit" hidden /></form>{failure && <ErrorPanel message={failure} />}
  </Dialog>
}
export function ConfirmDialog(props: DialogProps & { onConfirm(): Promise<void>; confirmLabel?: string; identity?: string }) { return <ConfirmDialogBody key={String(props.open) + ':' + (props.identity ?? '')} {...props} /> }
function ConfirmDialogBody({ onConfirm, confirmLabel = '确认', ...props }: DialogProps & { onConfirm(): Promise<void>; confirmLabel?: string }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), lock = useRef(false), mounted = useRef(true), epoch = useRef(0)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; epoch.current++ } }, [])
  useEffect(() => { if (!props.open) { epoch.current++; setError('') } }, [props.open])
  const confirm = async () => { if (lock.current) return; lock.current = true; setBusy(true); setError(''); const own = epoch.current; try { await onConfirm(); if (mounted.current && own === epoch.current) props.onClose() } catch (e) { if (mounted.current && own === epoch.current) setError(e instanceof Error ? e.message : '操作未完成。') } finally { lock.current = false; if (mounted.current) setBusy(false) } }
  return <Dialog {...props} busy={busy} footer={<><Button disabled={busy} onClick={props.onClose}>取消</Button><Button variant="primary" disabled={busy} onClick={() => { void confirm() }}>{confirmLabel}</Button></>}>{props.children}{error && <ErrorPanel message={error} />}</Dialog>
}

import { Component, createElement, useEffect, useId, useLayoutEffect, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactElement, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useKitStyles } from '../../ui-style.ts'
import { Button, type ButtonProps } from './basics.tsx'
export function StatusBanner({ tone = 'info', message, detail, action }: { tone?: 'info' | 'success' | 'error'; message: string; detail?: string; action?: ReactNode }) {
  useKitStyles()
  return <div className={`dpk-status ${tone === 'error' ? 'dpk-error' : ''}`} role={tone === 'error' ? 'alert' : 'status'}>{message}{detail && <details><summary>详情</summary><pre>{detail}</pre><AsyncActionButton action={() => navigator.clipboard.writeText(detail)}>复制诊断信息</AsyncActionButton></details>}{action}</div>
}
export function ErrorPanel({ message, detail, onRetry }: { message: string; detail?: string; onRetry?: () => void }) { return <StatusBanner tone="error" message={message} detail={detail} action={onRetry && <Button onClick={onRetry}>重试</Button>} /> }
export function EmptyState({ title = '暂无数据', description, action }: { title?: string; description?: string; action?: ReactNode }) { useKitStyles(); return <div className="dpk-empty"><strong>{title}</strong>{description && <p className="dpk-muted">{description}</p>}{action}</div> }
type AsyncActionProps = Omit<ButtonProps, 'onClick'> & { action(): Promise<unknown>; identity?: string; onCancel?: () => void; onSuccess?: () => void; onError?: (error: unknown) => void; successMessage?: string }
export function AsyncActionButton(props: AsyncActionProps) { return <AsyncActionButtonBody key={props.identity} {...props} /> }
function AsyncActionButtonBody({ action, identity: _identity, onCancel, onSuccess, onError, successMessage, children, ...props }: AsyncActionProps) {
  const [busy, setBusy] = useState(false), [feedback, setFeedback] = useState(''), lock = useRef(false), mounted = useRef(true)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  const run = async () => { if (lock.current) return; lock.current = true; setBusy(true); setFeedback(''); try { await action(); if (mounted.current) { setFeedback(successMessage ?? ''); onSuccess?.() } } catch (e) { if (mounted.current) { setFeedback(e instanceof Error ? e.message : '操作未完成'); onError?.(e) } } finally { lock.current = false; if (mounted.current) setBusy(false) } }
  return <span className="dpk-inline"><Button {...props} disabled={props.disabled || busy} aria-busy={busy} onClick={() => { void run() }}>{busy ? '处理中…' : children}</Button>{busy && onCancel && <Button onClick={onCancel}>取消请求</Button>}{feedback && <span role="status" className="dpk-muted">{feedback}</span>}</span>
}


import { Component, createElement, useEffect, useId, useLayoutEffect, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactElement, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useKitStyles } from '../../ui-style.ts'
import { Button } from './basics.tsx'
import { ErrorPanel, EmptyState } from './feedback.tsx'
import { createPageRequestScope } from '../../http.ts'
import { usePortalTheme, useOverlayOwner } from '../provider.tsx'
export interface SelectOption { id: string; label: string; disabled?: boolean }
interface SelectCommon { value: string | undefined; onChange(value: string | undefined): void; label: string; debounceMs?: number; clearable?: boolean; disabled?: boolean; selectedOption?: SelectOption; renderOption?: (option: SelectOption) => ReactNode; filterOptions?: (items: readonly SelectOption[], query: string) => readonly SelectOption[] }
type LocalMode = { mode: 'local'; items: readonly SelectOption[]; options?: never; loadOptions?: never; query?: never; loading?: never; error?: never; onQueryChange?: never }
type AsyncMode = { mode: 'async'; loadOptions: (query: string, signal: AbortSignal) => Promise<readonly SelectOption[]>; items?: never; options?: never; query?: never; loading?: never; error?: never; onQueryChange?: never }
type RemoteMode = { mode: 'remote'; items: readonly SelectOption[]; query: string; onQueryChange(query: string): void; loading?: boolean; error?: string; options?: never; loadOptions?: never }
type LegacyMode = { mode?: undefined; options?: readonly SelectOption[]; loadOptions?: (query: string, signal: AbortSignal) => Promise<readonly SelectOption[]>; items?: never; query?: never; loading?: never; error?: never; onQueryChange?: never }
export type SearchSelectProps = SelectCommon & (LocalMode | AsyncMode | RemoteMode | LegacyMode)
export function SearchSelect(props: SearchSelectProps) {
  if (props.mode && props.options !== undefined) throw new Error('Cannot mix legacy options with select mode')
  if (props.mode === 'local' && props.loadOptions || props.mode === 'remote' && props.loadOptions || props.mode === 'async' && props.items) throw new Error('SearchSelect data modes are mutually exclusive')
  if (!props.mode && props.options && props.loadOptions) throw new Error('Legacy options and loadOptions are mutually exclusive')
  return <SearchSelectBody {...props} />
}
function SearchSelectBody({ value, onChange, label, options: legacyOptions, items, mode, selectedOption, filterOptions, renderOption, query: remoteQuery, onQueryChange, loading: remoteLoading, error: remoteError, loadOptions, debounceMs = 250, clearable = true, disabled }: SearchSelectProps) {
  useKitStyles()
  const [open, setOpen] = useState(false), [query, setQuery] = useState(''), [loaded, setLoaded] = useState<readonly SelectOption[]>([]), [busy, setBusy] = useState(false), [error, setError] = useState(''), [active, setActive] = useState(0), [rect, setRect] = useState<{ top: number; left: number; width: number; maxHeight: number }>()
  const anchor = useRef<HTMLDivElement>(null), popup = useRef<HTMLDivElement>(null), input = useRef<HTMLInputElement>(null), id = useId()
  const portal = usePortalTheme(anchor, open), owner = useOverlayOwner(), options = items ?? legacyOptions ?? []
  const currentQuery = remoteQuery ?? query, updateQuery = onQueryChange ?? setQuery
  const selectedLabel = useRef({ id: '', label: '' })
  const found = selectedOption?.id === value ? selectedOption : [...options, ...loaded].find(x => x.id === value); if (found) selectedLabel.current = { id: found.id, label: found.label }
  const filtered = loadOptions ? loaded : mode === 'remote' ? options : filterOptions ? filterOptions(options, currentQuery) : options.filter(x => x.label.toLocaleLowerCase().includes(currentQuery.toLocaleLowerCase()))
  if (new Set(filtered.map(item => item.id)).size !== filtered.length) throw new Error('SearchSelect IDs must be unique')
  useEffect(() => { if (disabled) setOpen(false) }, [disabled])
  const select = (item: SelectOption) => { if (item.disabled) return; selectedLabel.current = { id: item.id, label: item.label }; onChange(item.id); setOpen(false); anchor.current?.querySelector('button')?.focus() }
  useEffect(() => {
    if (!open || !loadOptions) return
    const scope = createPageRequestScope(); setBusy(true); setError(''); setLoaded([])
    const timer = setTimeout(() => { void scope.run(signal => loadOptions(currentQuery, signal), result => { setLoaded(result); setBusy(false) }).catch(e => { setError(e instanceof Error ? e.message : '加载失败'); setBusy(false) }) }, debounceMs)
    return () => { clearTimeout(timer); scope.dispose() }
  }, [open, currentQuery, loadOptions, debounceMs])
  useEffect(() => { setActive(0) }, [currentQuery, loaded])
  useLayoutEffect(() => { if (open && rect) input.current?.focus() }, [open, !!rect])
  useLayoutEffect(() => {
    if (!open) return
    const place = () => { const box = anchor.current?.getBoundingClientRect(); if (!box) return; const width = Math.min(Math.max(220, box.width), window.innerWidth - 16); const below = window.innerHeight - box.bottom - 12; const height = Math.min(260, Math.max(100, below >= 150 ? below : box.top - 12)); setRect({ width, left: Math.max(8, Math.min(box.left, window.innerWidth - width - 8)), top: below >= 150 ? box.bottom + 4 : Math.max(8, box.top - height - 4), maxHeight: height }) }
    place(); input.current?.focus()
    const outside = (event: PointerEvent) => { if (!anchor.current?.contains(event.target as Node) && !popup.current?.contains(event.target as Node)) setOpen(false) }
    window.addEventListener('resize', place); window.addEventListener('scroll', place, true); anchor.current?.ownerDocument.addEventListener('pointerdown', outside)
    const doc = anchor.current?.ownerDocument
    return () => { window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true); doc?.removeEventListener('pointerdown', outside) }
  }, [open])
  const next = (delta: number) => { if (!filtered.length) return; let candidate = active; for (let n = 0; n < filtered.length; n++) { candidate = (candidate + delta + filtered.length) % filtered.length; if (!filtered[candidate].disabled) { setActive(candidate); return } } }
  const shownBusy = remoteLoading ?? busy, shownError = remoteError ?? error
  return <div className="dpk-select" ref={anchor}><div className="dpk-select-trigger"><Button disabled={disabled} aria-haspopup="listbox" aria-expanded={open && !disabled} aria-controls={id} onClick={() => { updateQuery(''); setOpen(!open) }}>{value ? (found?.label ?? (!mode && selectedLabel.current.id === value ? selectedLabel.current.label : value)) : label}</Button>{clearable && value && <Button disabled={disabled} aria-label={`清空${label}`} onClick={() => { selectedLabel.current = { id: '', label: '' }; onChange(undefined) }}>清空</Button>}</div>
    {open && !disabled && rect && portal.document && createPortal(<div ref={popup} id={id} data-dpk-owner={owner} data-dpk-popup className="dpk-root dpk-listbox" style={{ ...rect, ...portal.style, height: 'auto', display: 'block' }}><div className="dpk-select-search"><input ref={input} aria-label={`搜索${label}`} role="combobox" aria-expanded="true" aria-controls={`${id}-options`} aria-activedescendant={filtered[active] ? `${id}-${filtered[active].id}` : undefined} value={currentQuery} onChange={e => updateQuery(e.target.value)} onKeyDown={e => {
      if (e.nativeEvent.isComposing) return
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); next(e.key === 'ArrowDown' ? 1 : -1) }
      if (e.key === 'Enter') { e.preventDefault(); if (filtered[active]) select(filtered[active]) }
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setOpen(false); anchor.current?.querySelector('button')?.focus() }
      if (e.key === 'Tab') setOpen(false)
    }} /></div><div id={`${id}-options`} role="listbox" aria-label={label}>{filtered.map((item, index) => <button key={item.id} id={`${id}-${item.id}`} type="button" role="option" aria-selected={item.id === value} disabled={item.disabled} data-active={index === active} className="dpk-option" onMouseEnter={() => setActive(index)} onClick={() => select(item)}>{renderOption ? renderOption(item) : item.label}</button>)}</div>{shownBusy && <div role="status">正在加载…</div>}{shownError && <ErrorPanel message={shownError} />}{!shownBusy && !shownError && !filtered.length && <EmptyState title="没有匹配项" />}</div>, portal.document.body)}
  </div>
}


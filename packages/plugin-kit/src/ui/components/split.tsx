import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useKitStyles } from '../../ui-style.ts'
import { Button } from './basics.tsx'
export interface SplitPaneProps {
  first: ReactNode; second: ReactNode; size: number; onResize(size: number): void
  minFirst?: number; minSecond?: number; collapsed?: boolean; onCollapsedChange?: (collapsed: boolean) => void
  storageKey?: string; orientation?: 'horizontal' | 'vertical'; height?: number; narrowMode?: 'stack' | 'single'
  activePane?: 'first' | 'second'; onActivePaneChange?: (pane: 'first' | 'second') => void
}
export function SplitPane({ first, second, size, onResize, minFirst = 160, minSecond = 160, collapsed = false, onCollapsedChange, storageKey, orientation = 'horizontal', height, narrowMode = 'stack', activePane = 'first', onActivePaneChange }: SplitPaneProps) {
  useKitStyles()
  const root = useRef<HTMLDivElement>(null), measure = useRef<HTMLDivElement>(null), [extent, setExtent] = useState(800)
  const drag = useRef<{ start: number; size: number } | undefined>(undefined), frame = useRef<number | undefined>(undefined), pending = useRef<number | undefined>(undefined)
  const vertical = orientation === 'vertical'
  const callback = useRef(onResize); callback.current = onResize
  const clamp = (n: number) => Math.max(minFirst, Math.min(n, Math.max(minFirst, extent - minSecond - 8)))
  const resize = (n: number) => { const next = clamp(n); callback.current(next); if (storageKey) { try { localStorage.setItem('dpk:split:' + storageKey, String(next)) } catch { /* optional */ } } }
  const resizeRef = useRef(resize); resizeRef.current = resize
  const flush = () => { if (frame.current !== undefined) cancelAnimationFrame(frame.current); frame.current = undefined; if (pending.current !== undefined) { resizeRef.current(pending.current); pending.current = undefined } }
  useEffect(() => () => { if (frame.current !== undefined) cancelAnimationFrame(frame.current); pending.current = undefined; drag.current = undefined }, [])
  useLayoutEffect(() => { const observer = new ResizeObserver(entries => setExtent(vertical ? entries[0].contentRect.height : entries[0].contentRect.width)); if (measure.current) observer.observe(measure.current); return () => observer.disconnect() }, [vertical])
  useEffect(() => { if (storageKey) { try { const saved = localStorage.getItem('dpk:split:' + storageKey); if (saved !== null && Number.isFinite(Number(saved))) callback.current(Number(saved)) } catch { /* optional */ } } }, [storageKey])
  const narrow = extent < minFirst + minSecond + 8, single = narrow && narrowMode === 'single'
  return <div ref={root} style={vertical ? { height: height ?? minFirst + minSecond + 168, minHeight: minFirst + minSecond + 8, display: 'flex', flexDirection: 'column' } : undefined}>{onCollapsedChange && <Button onClick={() => onCollapsedChange(!collapsed)}>{collapsed ? '展开侧栏' : '收起侧栏'}</Button>}
    {single && onActivePaneChange && <nav aria-label="切换区域"><Button onClick={() => onActivePaneChange(activePane === 'first' ? 'second' : 'first')}>{activePane === 'first' ? '查看详情' : '返回资源列表'}</Button></nav>}
    <div ref={measure} className="dpk-split" data-stacked={narrow && !single} data-orientation={orientation} style={vertical && !narrow ? { flexDirection: 'column', flex: 1, minHeight: 0 } : undefined}>
      {!collapsed && (!single || activePane === 'first') && <div className="dpk-split-first" style={single ? undefined : vertical ? { height: clamp(size) } : { width: clamp(size) }}>{first}</div>}
      {!collapsed && !narrow && <div role="separator" tabIndex={0} aria-label={vertical ? '调整上下区域高度' : '调整左右区域宽度'} aria-orientation={vertical ? 'horizontal' : 'vertical'} aria-valuenow={clamp(size)} aria-valuemin={minFirst} aria-valuemax={Math.max(minFirst, extent - minSecond - 8)} className="dpk-divider" style={vertical ? { height: 8, width: '100%', cursor: 'row-resize' } : undefined}
        onKeyDown={e => { if (e.nativeEvent.isComposing) return; const minus = vertical ? 'ArrowUp' : 'ArrowLeft', plus = vertical ? 'ArrowDown' : 'ArrowRight'; if (e.key === minus || e.key === plus) { e.preventDefault(); resize(size + (e.key === minus ? -10 : 10)) } }}
        onPointerDown={e => { e.preventDefault(); drag.current = { start: vertical ? e.clientY : e.clientX, size }; e.currentTarget.setPointerCapture(e.pointerId) }}
        onPointerMove={e => { if (!drag.current) return; pending.current = drag.current.size + (vertical ? e.clientY : e.clientX) - drag.current.start; if (frame.current === undefined) frame.current = requestAnimationFrame(flush) }}
        onPointerUp={e => { flush(); drag.current = undefined; if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId) }}
        onPointerCancel={() => { flush(); drag.current = undefined }} onLostPointerCapture={() => { flush(); drag.current = undefined }} />}
      {(!single || collapsed || activePane === 'second') && <div className="dpk-split-second">{second}</div>}
    </div>
  </div>
}

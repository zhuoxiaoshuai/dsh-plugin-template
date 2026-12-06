import { Component, createElement, useEffect, useId, useLayoutEffect, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactElement, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useKitStyles } from '../../ui-style.ts'
import { Button } from './basics.tsx'
import { ErrorPanel, EmptyState, StatusBanner } from './feedback.tsx'
export interface TableColumn<T> { id: string; label: string; render(row: T): ReactNode; sortable?: boolean }
export function DataTable<T>({ rows, columns, rowId, selectedId, onSelect, sort, onSort, loading = false, error, onRetry, renderActions }: { rows: readonly T[]; columns: readonly TableColumn<T>[]; rowId(row: T): string; selectedId?: string; onSelect?(id: string): void; sort?: { column: string; direction: 'asc' | 'desc' }; onSort?(sort: { column: string; direction: 'asc' | 'desc' }): void; loading?: boolean; error?: string; onRetry?: () => void; renderActions?: (row: T) => ReactNode }) {
  useKitStyles()
  if (error) return <ErrorPanel message={error} onRetry={onRetry} />
  if (loading && !rows.length) return <StatusBanner message="正在加载…" />
  if (!rows.length) return <EmptyState />
  const ids = rows.map(rowId); if (new Set(ids).size !== ids.length) throw new Error('DataTable row IDs must be unique')
  return <div className="dpk-table-wrap" aria-busy={loading}>{loading && <StatusBanner message="正在刷新…" />}<table className="dpk-table"><thead><tr>{onSelect && <th>选择</th>}{columns.map(column => <th key={column.id} aria-sort={sort?.column === column.id ? sort.direction === 'asc' ? 'ascending' : 'descending' : undefined}>{column.sortable && onSort ? <Button onClick={() => onSort({ column: column.id, direction: sort?.column === column.id && sort.direction === 'asc' ? 'desc' : 'asc' })}>{column.label}</Button> : column.label}</th>)}{renderActions && <th>操作</th>}</tr></thead><tbody>{rows.map(row => { const id = rowId(row); return <tr key={id} aria-selected={selectedId === id}>{onSelect && <td><Button aria-label={`选择 ${id}`} onClick={() => onSelect(id)}>{selectedId === id ? '已选中' : '选择'}</Button></td>}{columns.map(column => <td key={column.id}>{column.render(row)}</td>)}{renderActions && <td>{renderActions(row)}</td>}</tr> })}</tbody></table></div>
}
export function Pagination({ page, pageSize = 20, total, onChange }: { page: number; pageSize?: number; total: number; onChange(page: number): void }) {
  if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(pageSize) || pageSize < 1 || !Number.isSafeInteger(total) || total < 0) throw new RangeError('Invalid pagination values')
  const pages = Math.max(1, Math.ceil(total / pageSize))
  return <nav className="dpk-pagination" aria-label="分页"><span>第 {page} / {pages} 页 · {total} 条</span><Button disabled={page <= 1} onClick={() => onChange(page - 1)}>上一页</Button><Button disabled={page >= pages} onClick={() => onChange(page + 1)}>下一页</Button></nav>
}
export interface TreeNode { id: string; label: string; icon?: ReactNode; badge?: ReactNode; children?: readonly TreeNode[]; expandable?: boolean; loading?: boolean; error?: string }
export function TreeView({ nodes, expandedIds, onExpandedChange, selectedId, onSelect, onLoad, renderLabel, renderActions }: { nodes: readonly TreeNode[]; expandedIds: ReadonlySet<string>; onExpandedChange(ids: ReadonlySet<string>): void; selectedId?: string; onSelect(id: string): void; onLoad?(id: string): void; renderLabel?(node: TreeNode): ReactNode; renderActions?(node: TreeNode): ReactNode }) {
  useKitStyles()
  const root = useRef<HTMLUListElement>(null), visible: { node: TreeNode; parent?: string }[] = [], allIds = new Set<string>()
  const validate = (items: readonly TreeNode[]) => { for (const node of items) { if (allIds.has(node.id)) throw new Error('Tree IDs must be unique'); allIds.add(node.id); if (node.children) validate(node.children) } }; validate(nodes)
  const visit = (items: readonly TreeNode[], parent?: string) => { for (const node of items) { visible.push({ node, parent }); if (expandedIds.has(node.id) && node.children) visit(node.children, node.id) } }; visit(nodes)
  const [focusedId, setFocusedId] = useState<string>()
  const tabStop = visible.some(item => item.node.id === focusedId) ? focusedId : visible.some(item => item.node.id === selectedId) ? selectedId : visible[0]?.node.id
  const toggle = (node: TreeNode, expand = !expandedIds.has(node.id)) => { const next = new Set(expandedIds); if (expand) { next.add(node.id); if (!node.children && !node.loading && !node.error) onLoad?.(node.id) } else next.delete(node.id); onExpandedChange(next) }
  const focus = (id: string) => { root.current?.querySelector<HTMLElement>(`[data-tree-id="${CSS.escape(id)}"]`)?.focus() }
  const render = (items: readonly TreeNode[], level: number): ReactNode => items.map(node => {
    const branch = !!node.children?.length || node.expandable, expanded = expandedIds.has(node.id)
    return <li key={node.id} role="treeitem" data-tree-id={node.id} tabIndex={tabStop === node.id ? 0 : -1} onFocus={e => { if (e.target === e.currentTarget) setFocusedId(node.id) }} aria-level={level} aria-selected={selectedId === node.id} aria-expanded={branch ? expanded : undefined}
      onKeyDown={e => { if (e.target !== e.currentTarget || e.nativeEvent.isComposing) return; const index = visible.findIndex(x => x.node.id === node.id); if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const next = visible[Math.max(0, Math.min(visible.length - 1, index + (e.key === 'ArrowDown' ? 1 : -1)))]; if (next) { focus(next.node.id) } } else if (e.key === 'ArrowRight' && branch) { e.preventDefault(); if (!expanded) toggle(node, true); else if (node.children?.[0]) { focus(node.children[0].id) } } else if (e.key === 'ArrowLeft') { e.preventDefault(); if (expanded) toggle(node, false); else { const parent = visible[index].parent; if (parent) { focus(parent) } } } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(node.id); if (branch) toggle(node) } }}>
      <div className="dpk-tree-row" data-selected={selectedId === node.id}>{branch && <Button tabIndex={-1} aria-label={`${expanded ? '折叠' : '展开'} ${node.label}`} onClick={() => toggle(node)}>{expanded ? '−' : '+'}</Button>}<button type="button" tabIndex={-1} className="dpk-tree-label" onClick={() => { onSelect(node.id); focus(node.id) }}>{node.icon}{renderLabel ? renderLabel(node) : node.label}{node.badge}</button>{renderActions?.(node)}</div>
      {expanded && <>{node.loading && <span role="status">正在加载…</span>}{node.error && <ErrorPanel message={node.error} onRetry={onLoad ? () => onLoad(node.id) : undefined} />}{node.children && <ul role="group">{render(node.children, level + 1)}</ul>}</>}
    </li>
  })
  return nodes.length ? <ul ref={root} role="tree" aria-label="资源树" className="dpk-tree">{render(nodes, 1)}</ul> : <EmptyState />
}

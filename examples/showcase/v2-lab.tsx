import { useCallback, useEffect, useRef, useState } from 'react'
import { PluginUiProvider, PageShell, Button, Dialog, FormDialog, FormField, Input, SearchSelect, ActionMenu, TreeView, AsyncActionButton, StatusBanner, SplitPane, DataTable } from 'dsh-plugin-kit/ui'
import { createRequestScope } from 'dsh-plugin-kit/http'
import type { TreeNode } from 'dsh-plugin-kit/ui'
export function V2Lab() {
  const [dialog, setDialog] = useState(false), [value, setValue] = useState<string>(), [disabled, setDisabled] = useState(false), [query, setQuery] = useState(''), [formOpen, setFormOpen] = useState(false), [identity, setIdentity] = useState('a'), [draft, setDraft] = useState({ name: '草稿 a' }), [count, setCount] = useState(0), [feedback, setFeedback] = useState(''), [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set()), [selected, setSelected] = useState<string>(), [nodes, setNodes] = useState<readonly TreeNode[]>([{ id: 'a', label: '并行节点 A', expandable: true }, { id: 'b', label: '并行节点 B', expandable: true }])
  const [verticalSize, setVerticalSize] = useState(180), [refreshing, setRefreshing] = useState(false)
  const scope = useRef(createRequestScope('lab'))
  useEffect(() => () => scope.current.dispose(), [])
  const load = useCallback(async (query: string, _signal: AbortSignal) => { await new Promise(resolve => setTimeout(resolve, query === 'old' ? 450 : 20)); if (query === 'old-error') throw Error('过期错误'); return [{ id: query || 'initial', label: '最新 ' + (query || 'initial') }] }, [])
  useEffect(() => { const change = () => { setFormOpen(false); setIdentity('b'); setDraft({ name: '草稿 b' }); queueMicrotask(() => setFormOpen(true)) }; window.addEventListener('lab:change-form', change); return () => window.removeEventListener('lab:change-form', change) }, [])
  return <PluginUiProvider tokens={{ '--dpk-bg': '#172033', '--dpk-fg': '#f6f7fb', '--dpk-accent': '#81a8ff' }} density="compact"><PageShell title="交互组合验证">
    <Button onClick={() => setDialog(true)}>打开组合弹窗</Button><Button onClick={() => setDisabled(d => !d)}>切换选择禁用</Button>
    <SearchSelect mode="remote" label="受控资源" value={value} onChange={setValue} selectedOption={value ? { id: value, label: '独立选中标签' } : undefined} query={query} onQueryChange={setQuery} items={query ? [{ id: query, label: query }] : [{ id: 'remote', label: '远程候选' }]} disabled={disabled} />
    <SearchSelect mode="local" label="自定义资源" value={undefined} onChange={setValue} items={[{ id: 'a', label: 'Alpha' }, { id: 'b', label: 'Beta', disabled: true }]} filterOptions={(items, q) => items.filter(item => item.id.startsWith(q))} renderOption={item => <span>{item.label} · 自定义</span>} />
    <SearchSelect mode="async" label="忽略取消资源" value={undefined} onChange={setValue} loadOptions={load} debounceMs={10} />
    <Button onClick={() => { setIdentity('a'); setDraft({ name: '草稿 a' }); setFormOpen(true) }}>打开身份表单</Button>
    <FormDialog identity={identity} open={formOpen} title="身份表单" value={draft} onChange={setDraft} onClose={() => setFormOpen(false)} onSubmit={async value => { setCount(n => n + 1); await new Promise(resolve => setTimeout(resolve, 350)); if (value.name.includes('失败')) throw Error('旧对象失败') }}>
      {({ value, onChange, busy }) => <FormField label="对象名称"><Input value={value.name} disabled={busy} onChange={e => onChange({ name: e.target.value })} /></FormField>}
    </FormDialog>
    <div data-testid="lab-submit-count">{count}</div>
    <AsyncActionButton identity={identity} action={async () => { await new Promise(resolve => setTimeout(resolve, 250)) }} onSuccess={() => setFeedback('旧动作回写')}>身份动作</AsyncActionButton><Button onClick={() => setIdentity('changed')}>切换动作身份</Button><StatusBanner message={feedback || '尚无动作回写'} />
    <TreeView nodes={nodes} expandedIds={expanded} onExpandedChange={setExpanded} selectedId={selected} onSelect={setSelected} renderActions={node => <Button onClick={() => setFeedback(node.id)}>节点操作 {node.id}</Button>} onLoad={id => {
      const ticket = scope.current.begin(); setNodes(items => items.map(node => node.id === id ? { ...node, loading: true } : node))
      void new Promise(resolve => setTimeout(resolve, id === 'a' ? 150 : 30)).then(() => { if (scope.current.isCurrent(ticket)) setNodes(items => items.map(node => node.id === id ? { ...node, loading: false, children: [{ id: id + '-child', label: '完成 ' + id }] } : node)) }).finally(() => scope.current.finish(ticket))
    }} /><div data-testid="lab-tree-selected">{selected ?? '未选择'}</div>
    <SplitPane orientation="vertical" height={420} size={verticalSize} onResize={setVerticalSize} minFirst={100} minSecond={100} first={<p>上方区域</p>} second={<p>下方区域</p>} />
    <Button onClick={() => setRefreshing(v => !v)}>切换保留数据刷新</Button><DataTable rows={[{ id: 'stable-row', label: '稳定结果' }]} rowId={row => row.id} loading={refreshing} columns={[{ id: 'label', label: '只读结果', render: row => row.label }]} renderActions={() => <Button>行操作</Button>} />
    <Dialog open={dialog} title="组合弹窗" onClose={() => setDialog(false)}><Input aria-label="弹窗输入" /><SearchSelect mode="local" label="弹窗资源" value={undefined} onChange={setValue} items={[{ id: 'nested', label: '嵌套资源' }]} /><ActionMenu label="分组菜单" actions={[{ id: 'group', label: '操作分组', type: 'label' }, { id: 'parent', label: '更多选项', submenu: [{ id: 'child', label: '子菜单操作', onClick() {} }] }]} /></Dialog>
  </PageShell></PluginUiProvider>
}

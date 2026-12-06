import { useCallback, useEffect, useRef, useState } from 'react'
import type { PluginPageContext } from 'dsh-plugin-kit/client'
import { PageShell, Toolbar, Button, Input, Checkbox, FormField, FormDialog, ConfirmDialog, Dialog, SearchSelect, StatusBanner, ErrorPanel, EmptyState, AsyncActionButton, SplitPane, DataTable, Pagination, TreeView, ActionMenu, type TreeNode } from 'dsh-plugin-kit/ui'

const initialRows = Array.from({ length: 43 }, (_, index) => ({ id: `service-${index + 1}`, name: index === 2 ? '订单服务：用于演示长文本与侧栏显示的资源名称' : `示例服务 ${index + 1}`, environment: index % 2 ? '开发' : '测试' }))
const delay = (ms: number, signal?: AbortSignal) => new Promise<void>((resolve, reject) => {
  if (signal?.aborted) { reject(new Error('查询已取消')); return }
  const abort = () => { clearTimeout(timer); reject(new Error('查询已取消')) }
  const timer = setTimeout(() => { signal?.removeEventListener('abort', abort); resolve() }, ms)
  signal?.addEventListener('abort', abort, { once: true })
})
export function WorkbenchPage(_context: Partial<PluginPageContext> = {}) {
  const lifetime = useRef(new AbortController())
  useEffect(() => { lifetime.current = new AbortController(); return () => lifetime.current.abort() }, [])
  const [rows, setRows] = useState(initialRows), [selected, setSelected] = useState<string>(), [filter, setFilter] = useState<string>(), [page, setPage] = useState(1), [sort, setSort] = useState<{ column: string; direction: 'asc' | 'desc' }>(), [size, setSize] = useState(190), [collapsed, setCollapsed] = useState(false)
  const [dialog, setDialog] = useState(false), [form, setForm] = useState({ name: '', environment: '测试', fail: false }), [notice, setNotice] = useState('这里使用模拟数据，展示公共组件的交互。'), [submitted, setSubmitted] = useState(0)
  const [confirm, setConfirm] = useState(false), [nested, setNested] = useState(false), [asyncSelection, setAsyncSelection] = useState<string>(), [error, setError] = useState(false), [loading, setLoading] = useState(false), [empty, setEmpty] = useState(false)
  const [tree, setTree] = useState<readonly TreeNode[]>([{ id: 'resources', label: '服务资源', expandable: true }, { id: 'docs', label: '说明', children: [{ id: 'readme', label: '接入说明' }] }, { id: 'failed', label: '失败节点', expandable: true, error: '模拟节点加载失败' }]), [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set()), [treeSelected, setTreeSelected] = useState<string>()
  const load = useCallback(async (query: string, signal: AbortSignal) => {
    await delay(query === 'slow' ? 600 : 60, signal)
    if (signal.aborted) throw new Error('查询已取消')
    if (query === 'error') throw new Error('模拟搜索加载失败')
    return [{ id: query || 'default', label: query ? `搜索结果 ${query}` : '异步默认选项' }]
  }, [])
  let filtered = filter ? rows.filter(row => row.environment === filter) : rows
  if (sort) filtered = [...filtered].sort((a, b) => a.name.localeCompare(b.name, 'zh') * (sort.direction === 'asc' ? 1 : -1))
  const chosen = rows.find(row => row.id === selected)
  return <PageShell title="组件工作台" description="搜索、资源列表、详情和表单操作共用同一套交互。" toolbar={<Toolbar primary={{ id: 'create', label: '新增服务', onClick: () => { setForm({ name: '', environment: '测试', fail: false }); setDialog(true) } }} secondary={[{ id: 'nested', label: '弹窗与菜单', onClick: () => setNested(true) }, { id: 'refresh', label: '刷新提示', onClick: () => setNotice('已刷新示例数据') }, { id: 'disabled', label: '受限操作', disabled: true, disabledReason: '请先选择资源', onClick() {} }]} />}
    status={<StatusBanner message={notice} />}>
    <div className="dpk-inline"><SearchSelect label="筛选环境" value={filter} options={[{ id: '开发', label: '开发' }, { id: '测试', label: '测试' }]} onChange={value => { setFilter(value); setPage(1) }} /><Button onClick={() => setLoading(!loading)}>切换加载态</Button><Button onClick={() => setError(!error)}>切换错误态</Button><Button onClick={() => setEmpty(!empty)}>切换空态</Button></div>
    <SplitPane size={size} onResize={setSize} minFirst={140} minSecond={220} collapsed={collapsed} onCollapsedChange={setCollapsed} first={<TreeView nodes={tree} expandedIds={expanded} onExpandedChange={setExpanded} selectedId={treeSelected} onSelect={setTreeSelected} onLoad={id => {
      setTree(items => items.map(node => node.id === id ? { ...node, loading: true, error: undefined } : node))
      void delay(120, lifetime.current.signal).then(() => setTree(items => items.map(node => node.id === id ? { ...node, loading: false, children: [{ id: `${id}-child-1`, label: id === 'failed' ? '恢复资源' : '测试服务' }] } : node))).catch(() => {})
    }} />} second={<><DataTable rows={empty ? [] : filtered.slice((page - 1) * 10, page * 10)} rowId={row => row.id} selectedId={selected} onSelect={setSelected} sort={sort} onSort={setSort} loading={loading} error={error ? '模拟资源加载失败' : undefined} onRetry={() => setError(false)} columns={[{ id: 'name', label: '名称', sortable: true, render: row => row.name }, { id: 'environment', label: '环境', render: row => row.environment }]} /><Pagination page={page} pageSize={10} total={filtered.length} onChange={setPage} /></>} />
    <h3>资源详情</h3>{chosen ? <div><strong>{chosen.name}</strong><p className="dpk-muted">{chosen.id} · {chosen.environment}</p><Button onClick={() => setConfirm(true)}>确认操作</Button></div> : <EmptyState title="请选择一条服务" description="列表选中状态由页面管理。" />}
    <h3>异步选择</h3><SearchSelect label="异步资源" value={asyncSelection} onChange={setAsyncSelection} loadOptions={load} /><p className="dpk-muted">输入 slow / fast 可验证过期结果；输入 error 展示加载失败。</p>
    <h3>操作反馈</h3><AsyncActionButton action={() => delay(180, lifetime.current.signal)} onSuccess={() => setNotice('示例异步操作完成')}>执行示例操作</AsyncActionButton><ErrorPanel message="诊断信息示例" detail="REQUEST_TIMEOUT：仅表示未收到完整回执，请核验实际业务结果。" />
    <div data-testid="submission-count" aria-label="示例提交次数">提交次数：{submitted}</div>
    <FormDialog open={dialog} title="新增服务" onClose={() => setDialog(false)} value={form} onChange={setForm} validate={(value): Record<string, string> => value.name.trim() ? {} : { name: '请填写服务名称' }} onSubmit={async value => { setSubmitted(n => n + 1); await delay(250, lifetime.current.signal); if (value.fail) throw new Error('模拟保存失败，输入已保留'); setRows(items => [...items, { id: `service-${Date.now()}`, name: value.name, environment: value.environment }]); setNotice(`已新增 ${value.name}`) }}>
      {({ value, onChange, errors, busy }) => <><FormField label="服务名称" required error={errors.name}><Input value={value.name} disabled={busy} onChange={e => onChange({ ...value, name: e.target.value })} /></FormField><FormField label="环境"><Input value={value.environment} disabled={busy} onChange={e => onChange({ ...value, environment: e.target.value })} /></FormField><Checkbox label="模拟保存失败" checked={value.fail} disabled={busy} onChange={e => onChange({ ...value, fail: e.target.checked })} /></>}
    </FormDialog>
    <ConfirmDialog open={confirm} title="确认示例操作" onClose={() => setConfirm(false)} onConfirm={async () => { await delay(120, lifetime.current.signal); setNotice('示例操作已完成') }}>该弹窗只提交回调，实际权限由业务服务判断。</ConfirmDialog>
    <Dialog open={nested} title="弹窗中的操作菜单" onClose={() => setNested(false)}><p>菜单优先响应 Escape，关闭弹窗后焦点回到触发控件。</p><ActionMenu label="弹窗菜单" actions={[{ id: 'one', label: '示例菜单项', onClick: () => setNotice('菜单操作已触发') }]} /></Dialog>
  </PageShell>
}

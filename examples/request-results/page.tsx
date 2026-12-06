import { useState } from 'react'
import { AsyncActionButton, PageShell, SearchSelect, DataTable, StatusBanner } from 'dsh-plugin-kit/ui'
export function RequestResultsExample() {
  const [target, setTarget] = useState<string>(), [rows, setRows] = useState<{ id: string; value: string }[]>([]), [status, setStatus] = useState('请选择目标')
  return <PageShell title="请求与结果示例" status={<StatusBanner message={status} />}><SearchSelect mode="local" label="请求目标" items={[{ id: 'demo', label: '模拟目标' }]} value={target} onChange={setTarget} /><AsyncActionButton identity={target} disabled={!target} action={async () => { await new Promise(resolve => setTimeout(resolve, 100)); return { id: 'receipt-1', value: '由业务解释的模拟回执' } }} onSuccess={() => { setRows([{ id: 'receipt-1', value: '已收到模拟回执' }]); setStatus('业务示例确认已完成') }}>请求示例</AsyncActionButton><DataTable rows={rows} rowId={r => r.id} columns={[{ id: 'value', label: '回执', render: r => r.value }]} /></PageShell>
}

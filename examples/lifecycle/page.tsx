import { useEffect, useMemo, useState } from 'react'
import { Button, PageShell, StatusBanner } from 'dsh-plugin-kit/ui'
function createMockConnection() {
  let connected = true, viewers = 0
  return { attach() { viewers++; return () => { viewers-- } }, close() { connected = false }, state() { return { connected, viewers } } }
}
export function LifecycleExample() {
  const connection = useMemo(createMockConnection, []), [visible, setVisible] = useState(true), [mounted, setMounted] = useState(true), [state, setState] = useState(connection.state())
  useEffect(() => () => connection.close(), [connection])
  const refresh = () => setState(connection.state())
  return <PageShell title="视图与连接生命周期"><Button onClick={() => setVisible(v => !v)}>隐藏或显示视图</Button><Button onClick={() => setMounted(v => !v)}>挂载或卸载视图</Button><Button onClick={() => { connection.close(); refresh() }}>显式关闭连接</Button>{mounted && <MockView visible={visible} connection={connection} refresh={refresh} />}<StatusBanner message={`连接：${state.connected ? '保留' : '关闭'}；视图：${state.viewers}`} /></PageShell>
}
function MockView({ visible, connection, refresh }: { visible: boolean; connection: ReturnType<typeof createMockConnection>; refresh(): void }) {
  useEffect(() => { const detach = connection.attach(); refresh(); return () => { detach(); refresh() } }, [connection])
  return <div hidden={!visible}>业务连接由示例页面持有，隐藏与视图卸载只影响展示。</div>
}

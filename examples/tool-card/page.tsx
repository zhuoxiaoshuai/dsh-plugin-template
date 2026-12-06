import { Button, PageShell, StatusBanner, ActionMenu } from 'dsh-plugin-kit/ui'
import type { PluginPageContext } from 'dsh-plugin-kit/client'
export function ToolResultCard({ context, source = '示例工具结果' }: { context?: Partial<PluginPageContext>; source?: string }) {
  const download = () => { const url = URL.createObjectURL(new Blob([source], { type: 'text/plain;charset=utf-8' })); const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'result.txt'; anchor.click(); URL.revokeObjectURL(url) }
  return <PageShell title="工具结果卡片"><StatusBanner message="结果由宿主工具提供" detail={source} /><ActionMenu actions={[{ id: 'download', label: '下载结果', onClick: download }]} /><Button disabled={!context?.actions?.openTab} onClick={() => context?.actions?.openTab?.('tool-result-detail', { params: { source, conversationId: context?.conversationId } })}>打开详情页签</Button></PageShell>
}

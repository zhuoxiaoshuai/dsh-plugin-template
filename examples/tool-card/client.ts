import { createElement } from 'react'
import { cleanupStack } from 'dsh-plugin-kit/client'
import { ToolResultCard } from './page.tsx'
/** Register this beside a real host defineTool; no extra tool directory is maintained. */
export function registerResultCard(context: { effect(body: () => (() => void), label: string): unknown; slots: { inject(name: string, body: () => (() => void)): () => void; register(options: Record<string, unknown>, component: (props: any) => any): () => void } }, toolName: string) {
  context.effect(() => { const resources = cleanupStack(); try { resources.add(context.slots.inject('tool.call.toolview', () => context.slots.register({ name: 'tool.call.toolview', key: toolName }, props => createElement(ToolResultCard, { source: typeof props.result === 'string' ? props.result : '请按业务工具的结果结构解码。' })))); return resources.dispose } catch (e) { resources.dispose(); throw e } }, 'example: result card')
}

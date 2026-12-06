import { defineTool } from '@deepseek-ai/dsh-tools'
import { pluginVersion } from 'dsh-plugin-kit/host'
import { PLUGIN_ID } from './identity.ts'
export const name = PLUGIN_ID
export const inject = ['tools']
export function apply(ctx: any) {
  ctx.effect(() => ctx.tools.register(defineTool({
    name: '{{TOOL}}_status', description: 'Read-only plugin status and version.', parameters: {},
    output: { schema: { type: 'string' }, render: (_args: unknown, value: string) => [{ type: 'text', text: value }] },
    async execute() { return JSON.stringify({ status: 'ready', pluginVersion: pluginVersion() }) },
  })), PLUGIN_ID + ': tools')
}

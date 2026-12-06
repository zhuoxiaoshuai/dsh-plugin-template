import { readFileSync } from 'node:fs'
import { PLUGIN_ID } from './identity.ts'
export const name = PLUGIN_ID
export const inject = ['skills']
export function apply(ctx: any) {
  ctx.effect(() => ctx.skills.register({ name: PLUGIN_ID, description: {{LABEL}}, source: 'bundled',
    content: readFileSync(new URL('../skills/{{ID}}/SKILL.md', import.meta.url), 'utf8') }), PLUGIN_ID + ': skill')
}

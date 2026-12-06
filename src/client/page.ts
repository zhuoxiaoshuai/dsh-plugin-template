import { createElement as h } from 'react'
import type { ReactElement } from 'react'
import { pluginVersion } from 'dsh-plugin-kit/client'

/** 空白页本体。复制模板后只改这里。对接层传入已解析的 conversationId。 */
export function BlankPage(props: { conversationId: string }): ReactElement {
  const version = pluginVersion()
  return h('div', {
    style: {
      height: '100%',
      minHeight: 0,
      display: 'flex',
      flexDirection: 'column',
      boxSizing: 'border-box',
      padding: 16,
      color: 'inherit',
    },
  }, props.conversationId ? `空白页 ${props.conversationId} · ${version}` : `空白页 · ${version}`)
}

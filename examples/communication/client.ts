import { useEffect, useState } from 'react'
import type { PluginPageContext } from 'dsh-plugin-kit/client'
import { requestJson, usePageRequestScope } from 'dsh-plugin-kit/http'

interface Status { conversationId: string; available: boolean }
const isStatus = (value: unknown): value is Status => typeof value === 'object' && value !== null && typeof (value as Status).conversationId === 'string' && typeof (value as Status).available === 'boolean'
export function useExampleStatus(page: PluginPageContext) {
  const [state, setState] = useState<{ status?: Status; error?: unknown }>({})
  const scope = usePageRequestScope(`${page.conversationId}:${page.tabId}`)
  useEffect(() => {
    setState({})
    // Tab closure stops receiving UI replies; it does not cancel business execution.
    const close = () => scope.dispose()
    page.signal.addEventListener('abort', close, { once: true })
    if (!page.signal.aborted) void scope.run(signal => requestJson('/plugins/example/status?conversationId=' + encodeURIComponent(page.conversationId), { signal, validate: isStatus }), status => setState({ status }))
      .catch(error => setState({ error }))
    return () => page.signal.removeEventListener('abort', close)
  }, [scope, page.conversationId, page.signal])
  return state
}

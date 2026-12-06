import type { IncomingMessage } from 'node:http'
import { registerJsonRoute, type JsonRouteContext } from 'dsh-plugin-kit/host'

// The business supplies server-side ownership checks. Client IDs are lookup inputs only.
export function registerReadOnlyStatus(ctx: JsonRouteContext, canRead: (req: IncomingMessage, conversationId: string) => Promise<boolean>) {
  registerJsonRoute(ctx, {
    path: '/plugins/example/status', methods: ['GET'], maxBodyBytes: 1024,
    authorize: (req, url) => { const id = url.searchParams.get('conversationId'); return !!id && id.length <= 160 ? canRead(req, id) : false },
    validate: (body): body is Record<string, never> => typeof body === 'object' && body !== null && !Array.isArray(body) && Object.keys(body).length === 0,
    handle: ({ url }) => ({ conversationId: url.searchParams.get('conversationId'), available: true }),
  })
}

import { registerAuthorizedJsonRoute } from 'dsh-plugin-kit/host'
export function registerExample(context: unknown, allowedResource: (resourceId: string) => Promise<{ owner: string; resourceId: string } | false>) {
  registerAuthorizedJsonRoute(context, {
    path: '/plugins/example/resource', methods: ['POST'],
    validate: (body): body is { resourceId: string } => !!body && typeof (body as any).resourceId === 'string',
    authorize: ({ body }) => allowedResource(body.resourceId),
    handle: ({ authorized }) => ({ resourceId: authorized.resourceId, owner: authorized.owner }),
  })
}

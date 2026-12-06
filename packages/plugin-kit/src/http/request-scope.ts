export interface RequestTicket {
  readonly identity: string
  readonly epoch: number
  readonly signal: AbortSignal
}
export interface RequestScope {
  begin(): RequestTicket
  isCurrent(ticket: RequestTicket): boolean
  finish(ticket: RequestTicket): void
  cancel(ticket: RequestTicket): void
  invalidate(identity: string): void
  dispose(): void
}
/** Parallel reads share an identity, but never cancel one another. */
export function createRequestScope(identity: string): RequestScope {
  let current = identity, epoch = 0, closed = false
  const pending = new Map<RequestTicket, AbortController>()
  const invalidate = (next: string) => {
    current = next; epoch++
    for (const controller of pending.values()) controller.abort()
    pending.clear()
  }
  return {
    begin() {
      const controller = new AbortController()
      const ticket = Object.freeze({ identity: current, epoch, signal: controller.signal })
      if (closed) controller.abort(); else pending.set(ticket, controller)
      return ticket
    },
    isCurrent: ticket => !closed && pending.has(ticket) && ticket.identity === current && ticket.epoch === epoch && !ticket.signal.aborted,
    finish: ticket => { pending.delete(ticket) },
    cancel(ticket) { pending.get(ticket)?.abort(); pending.delete(ticket) },
    invalidate,
    dispose() { if (!closed) { closed = true; invalidate(current) } },
  }
}
export interface LatestRequestLane {
  run<T>(task: (signal: AbortSignal) => Promise<T>, accept: (value: T) => void): Promise<boolean>
  dispose(): void
}
/** One lane replaces only its own reads. Transport cancellation is not business cancellation. */
export function createLatestRequestLane(scope: RequestScope): LatestRequestLane {
  let active: RequestTicket | undefined, closed = false
  return {
    async run(task, accept) {
      if (closed) return false
      if (active) scope.cancel(active)
      const ticket = scope.begin(); active = ticket
      try {
        if (!scope.isCurrent(ticket)) return false
        const value = await task(ticket.signal)
        if (closed || active !== ticket || !scope.isCurrent(ticket)) return false
        accept(value); return true
      } catch (error) {
        if (closed || active !== ticket || !scope.isCurrent(ticket)) return false
        throw error
      } finally { scope.finish(ticket); if (active === ticket) active = undefined }
    },
    dispose() { if (!closed) { closed = true; if (active) scope.cancel(active); active = undefined } },
  }
}

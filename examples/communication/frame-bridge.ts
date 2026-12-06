/** Example transport only: business commands, authorization and execution results stay with the caller. */
export function createFrameBridge(receiver: Window, origin: string) {
  if (!origin || origin === '*' || origin === 'null') throw new Error('A concrete frame origin is required')
  let frame: Window | undefined, generation = 0, closed = false, sequence = 0
  const pending = new Map<string, { generation: number; accept(value: unknown): void; reject(error: Error): void; cleanup(): void }>()
  const rejectAll = () => { for (const item of pending.values()) { item.cleanup(); item.reject(Error('Frame replaced or bridge disposed')) }; pending.clear() }
  const receive = (event: MessageEvent) => {
    if (closed || event.origin !== origin || event.source !== frame) return
    const data = event.data
    if (!data || data.type !== 'reply' || typeof data.requestId !== 'string' || !Number.isSafeInteger(data.generation)) return
    const item = pending.get(data.requestId)
    if (!item || data.generation !== generation || data.generation !== item.generation) return
    pending.delete(data.requestId); item.cleanup(); item.accept(data.value)
  }
  receiver.addEventListener('message', receive)
  return {
    attach(next: Window) { if (closed) throw Error('Bridge disposed'); rejectAll(); frame = next; generation++ },
    request<T>(payload: unknown, validate: (value: unknown) => value is T, options: { signal?: AbortSignal; timeoutMs?: number } = {}): Promise<T> {
      if (closed || !frame || options.signal?.aborted) return Promise.reject(Error('Frame unavailable or request cancelled'))
      const timeout = options.timeoutMs ?? 30000
      if (!Number.isFinite(timeout) || timeout <= 0) return Promise.reject(new RangeError('timeoutMs must be positive'))
      const requestId = `${generation}:${++sequence}`, own = generation
      return new Promise<T>((accept, reject) => {
        const remove = () => { pending.delete(requestId); cleanup() }
        const abort = () => { remove(); reject(Error('Request cancelled; remote outcome is not inferred')) }
        const timer = setTimeout(() => { remove(); reject(Error('Request timed out; remote outcome is not inferred')) }, timeout)
        const cleanup = () => { clearTimeout(timer); options.signal?.removeEventListener('abort', abort) }
        pending.set(requestId, { generation: own, cleanup, reject, accept(value) { if (validate(value)) accept(value); else reject(Error('Invalid frame response')) } })
        options.signal?.addEventListener('abort', abort, { once: true })
        try { frame!.postMessage({ type: 'request', requestId, generation: own, payload }, origin) }
        catch (error) { remove(); reject(error) }
      })
    },
    dispose() { if (!closed) { closed = true; rejectAll(); frame = undefined; receiver.removeEventListener('message', receive) } },
  }
}

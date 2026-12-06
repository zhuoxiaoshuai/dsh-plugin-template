export type Dispose = () => void | Promise<void>

/** LIFO, idempotent cleanup. Every resource is attempted even if one fails. */
export function cleanupStack(onError: (error: unknown) => void = console.error) {
  let closed = false
  const values: Dispose[] = []
  const report = (error: unknown) => { try { onError(error) } catch { /* diagnostic must not stop cleanup */ } }
  return {
    add(dispose: Dispose) {
      if (closed) { try { void Promise.resolve(dispose()).catch(report) } catch (error) { report(error) } }
      else values.push(dispose)
      return dispose
    },
    dispose() {
      if (closed) return
      closed = true
      for (const dispose of values.splice(0).reverse()) {
        try { void Promise.resolve(dispose()).catch(report) } catch (error) { report(error) }
      }
    },
  }
}

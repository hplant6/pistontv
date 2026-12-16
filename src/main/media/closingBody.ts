/**
 * A reply's body that ends its download when the page stops reading it. Electron's net.fetch leaves the
 * connection open when its body is cancelled, full of data nobody reads; Chromium allows six to a server, so
 * after a few seeks, stops and changes of track in a film nothing more from that server loaded (2026-12-15).
 * `end` aborts the fetch the body came from.
 */
export function closingBody(body: ReadableStream<Uint8Array>, end: () => void): ReadableStream<Uint8Array> {
  const reader = body.getReader()
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { done, value } = await reader.read()
        if (done) controller.close()
        else controller.enqueue(value)
      } catch (err) {
        controller.error(err)
      }
    },
    cancel(reason) {
      end()
      // Already aborted: the reader saying so isn't news.
      reader.cancel(reason).catch(() => undefined)
    }
  })
}

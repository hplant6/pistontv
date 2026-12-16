import { describe, expect, it, vi } from 'vitest'
import { closingBody } from './closingBody'

const bytes = (...parts: number[]): ReadableStream<Uint8Array> =>
  new ReadableStream({
    start(c) {
      for (const p of parts) c.enqueue(new Uint8Array([p]))
      c.close()
    }
  })

describe('closingBody', () => {
  it('passes everything through, and leaves a finished download alone', async () => {
    const end = vi.fn()
    expect([...new Uint8Array(await new Response(closingBody(bytes(1, 2, 3), end)).arrayBuffer())]).toEqual([1, 2, 3])
    expect(end).not.toHaveBeenCalled()
  })

  it('ends the download when the page stops reading', async () => {
    const end = vi.fn()
    const reader = closingBody(new ReadableStream({ pull: (c) => c.enqueue(new Uint8Array(1000)) }), end).getReader()
    await reader.read()
    await reader.cancel()
    expect(end).toHaveBeenCalledOnce()
  })
})

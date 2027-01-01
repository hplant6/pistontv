/** `run` at once, then at most every `ms` however often it's asked for; the last ask is never lost. */
export function throttled(run: () => void, ms: number): () => void {
  let last = -Infinity
  let timer: ReturnType<typeof setTimeout> | undefined
  const go = (): void => {
    timer = undefined
    last = Date.now()
    run()
  }
  return () => {
    if (timer) return
    const wait = last + ms - Date.now()
    if (wait <= 0) go()
    else timer = setTimeout(go, wait)
  }
}

// How a name is set large in the Ink theme: broken into the lines that let it be biggest in the room it has.

export interface InkFit {
  lines: string[]
  size: number
}

/** Line height, as a share of the capitals' height: lines nearly touch. */
export const INK_LINE = 1.06
const MOST_LINES = 5

/**
 * `measure`: a text's width at size 1. Every way of breaking the words into so many lines is balanced to the narrowest
 * widest line; the count giving the largest type wins, fewer lines on a tie.
 */
export function fitName(name: string, measure: (text: string) => number, room: { width: number; height: number; most: number; /** The font's line height, as a share of its size. */ line: number }): InkFit {
  // "Castlevania - Symphony of the Night": the line break stands for the dash.
  const words = name.split(/\s+/).filter((w) => w && !/^[-–—:]$/.test(w))
  if (!words.length) return { lines: [name], size: room.most }
  const width = words.map((_, from) => words.slice(from).map((__, n) => measure(words.slice(from, from + n + 1).join(' '))))
  let best: InkFit = { lines: [], size: 0 }
  // narrowest[i]: the words from i on, in the lines left to them.
  let after = words.map((_, i) => ({ widest: width[i][words.length - i - 1], breaks: [words.length] }))
  for (let lines = 1; lines <= Math.min(MOST_LINES, words.length); lines++) {
    if (lines > 1)
      after = words.map((_, i) => {
        let found = { widest: Infinity, breaks: [] as number[] }
        for (let end = i + 1; end < words.length; end++) {
          const rest = after[end]
          const widest = Math.max(width[i][end - i - 1], rest.widest)
          if (rest.breaks.length === lines - 1 && widest < found.widest) found = { widest, breaks: [end, ...rest.breaks] }
        }
        return found
      })
    const { widest, breaks } = after[0]
    if (breaks.length !== lines) continue
    const size = Math.floor(Math.min(room.width / widest, room.height / (lines * room.line), room.most))
    if (size > best.size) best = { size, lines: breaks.map((end, n) => words.slice(n ? breaks[n - 1] : 0, end).join(' ')) }
  }
  return best
}

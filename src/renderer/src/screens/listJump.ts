// The right stick's letter jumps in List and Cover grid (Henry 2026-12-13: long lists).

/** The letter a title files under: its first letter or digit (digits all under #). "The" counts, as the lists sort it. */
export function initialOf(title: string): string {
  const c = title.match(/[\p{L}\p{N}]/u)?.[0]?.toUpperCase() ?? '#'
  return /\p{N}/u.test(c) ? '#' : c
}

/** Where the right stick's left/right lands: the next letter's first entry, or this letter's first (back to the
 *  previous letter's when already there). */
export function letterJump(titles: string[], at: number, step: -1 | 1): number {
  const letter = (i: number): string => initialOf(titles[i])
  if (step > 0) {
    for (let i = at + 1; i < titles.length; i++) if (letter(i) !== letter(at)) return i
    return titles.length - 1
  }
  let i = at
  if (i > 0 && letter(i - 1) !== letter(i)) i--
  while (i > 0 && letter(i - 1) === letter(i)) i--
  return i
}

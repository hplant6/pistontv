/** What's being got, from main's label for it: "SNES", "Steam games", "Artist photos". */
export function artTitle(label: string): string {
  if (/ (photos|trailers|tiles)$/.test(label)) return `Getting ${label.replace(/^(Artist|App) /, (first) => first.toLowerCase())}`
  return `Getting ${label.replace(/ games$/, '')} artwork`
}

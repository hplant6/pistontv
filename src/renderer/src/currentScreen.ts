// The screen showing (a tab, or Settings), for what's opened over it without being told,
// like the game menu making a playlist for the tab it was opened on. App keeps it current.

let current = 'home'

export const currentScreen = (): string => current

/** Those before it, latest first. */
let before: string[] = []
export const screensBefore = (): string[] => before

export function setCurrentScreen(screen: string): void {
  if (screen === current) return
  before = [current, ...before.filter((s) => s !== current && s !== screen)].slice(0, 3)
  current = screen
}

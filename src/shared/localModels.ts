// The models pistonTV offers to install for Local AI (Henry 2026-12-28), best first, each with how it did in our own tests:
// 22 requests, three times each, and 10 voice searches, three times each, with pistonTV's real instructions and tools.
export interface TestedModel {
  name: string
  /** Requests and voice searches it got right, of 100. */
  right: number
  voice: number
  /** Bytes to download. */
  size: number
  /** Graphics memory it takes while loaded, in GiB, with room for the conversation: measured. */
  uses: number
  /** The graphics card it takes, in GB: that with pistonTV's own share, up to a size cards come in. */
  card: number
  /** Good enough to offer. The others are listed so no one spends the download finding out. */
  offer: boolean
}

export const TESTED_MODELS: TestedModel[] = [
  { name: 'gemma4:12b', right: 100, voice: 100, size: 8_021_618_941, uses: 9.3, card: 12, offer: true },
  { name: 'qwen3.5:4b', right: 95, voice: 80, size: 3_324_173_934, uses: 4.8, card: 8, offer: true },
  { name: 'gemma4:e4b', right: 89, voice: 93, size: 6_583_656_505, uses: 5.1, card: 8, offer: true },
  { name: 'gpt-oss:20b', right: 88, voice: 97, size: 13_793_441_244, uses: 12.8, card: 16, offer: true },
  { name: 'qwen3.5:9b', right: 61, voice: 93, size: 6_550_825_550, uses: 7.4, card: 10, offer: false }
]

/** What pistonTV itself keeps of the graphics memory, in GiB (1.4 measured at 4K, and a little over). */
export const OWN_SHARE = 1.8

/** Whether a model fits beside pistonTV; null when the card's memory isn't known. */
export const fits = (model: TestedModel, vram: number | null): boolean | null => (vram === null ? null : model.uses + OWN_SHARE <= vram / 2 ** 30)

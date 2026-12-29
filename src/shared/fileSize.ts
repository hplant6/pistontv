/** A size in words, as the drive counts it: "2.1 GB", "265 MB", "12 KB". */
export function fileSize(bytes: number): string {
  if (bytes >= 1e12) return `${(bytes / 1e12).toFixed(1)} TB`
  if (bytes >= 1e11) return `${Math.round(bytes / 1e9)} GB`
  if (bytes >= 999.5e6) return `${(bytes / 1e9).toFixed(1)} GB`
  if (bytes >= 999.5e3) return `${Math.round(bytes / 1e6)} MB`
  return bytes ? `${Math.max(1, Math.round(bytes / 1000))} KB` : '0 KB'
}

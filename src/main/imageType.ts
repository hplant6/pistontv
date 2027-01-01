/** What a cover's bytes are, going by how they start: covers are only ever one of these two. */
export function imageType(bytes: Buffer): 'image/png' | 'image/jpeg' {
  return bytes[0] === 0x89 && bytes[1] === 0x50 ? 'image/png' : 'image/jpeg'
}

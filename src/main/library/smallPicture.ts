import { nativeImage } from 'electron'

// A photograph kept as a PNG is several times the size it need be: the same picture, as big, as a JPEG.

const QUALITY = 90

/** The picture as a JPEG; null if it isn't one that's read, has see-through parts, or wouldn't be much smaller. */
export function asJpeg(bytes: Buffer): Buffer | null {
  const image = nativeImage.createFromBuffer(bytes)
  if (image.isEmpty()) return null
  const pixels = image.toBitmap()
  for (let i = 3; i < pixels.length; i += 4) if (pixels[i] !== 255) return null
  const jpeg = image.toJPEG(QUALITY)
  if (jpeg.length > bytes.length * 0.9) return null
  // Read back before anything's deleted for it.
  const [was, is] = [image.getSize(), nativeImage.createFromBuffer(jpeg).getSize()]
  return was.width === is.width && was.height === is.height ? jpeg : null
}

/** A name's size (px) in the side bar, where the logos sit: smaller as it's longer, then over two lines. */
export const nameSize = (name: string): number => Math.max(42, Math.min(80, Math.floor(350 / (0.6 * Math.max(1, name.length)))))

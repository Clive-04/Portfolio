/** WCAG contrast helpers, used to check text against the worst-case backdrop pixel. */
export type RGB = [number, number, number]

/** `fg` at `alpha` laid over an opaque `bg`. */
export function composite(fg: RGB, alpha: number, bg: RGB): RGB {
  return fg.map((v, i) => Math.round(v * alpha + bg[i] * (1 - alpha))) as RGB
}

const luminance = (c: RGB): number => {
  const [r, g, b] = c.map((v) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrastRatio(a: RGB, b: RGB): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

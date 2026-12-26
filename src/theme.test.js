import { describe, expect, it } from 'vitest'
import { darkColors, lightColors } from './theme'

// WCAG contrast ratio between two #rrggbb colours
const luminance = (hex) => {
  const channel = (i) => {
    const v = parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16) / 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel(0) + 0.7152 * channel(1) + 0.0722 * channel(2)
}
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

describe.each([
  ['light', lightColors],
  ['dark', darkColors],
])('the %s palette', (_name, c) => {
  it('keeps normal text readable (4.5:1) on every surface it is drawn on', () => {
    ;[c.text, c.muted].forEach((text) => [c.bg, c.workspace, c.surface].forEach((surface) => expect(contrast(text, surface)).toBeGreaterThanOrEqual(4.5)))
  })

  it('keeps the text on a brand-coloured button readable (4.5:1)', () => {
    expect(contrast(c.onBrand, c.brand)).toBeGreaterThanOrEqual(4.5)
  })

  it('keeps the brand colour itself readable as text on the page (4.5:1)', () => {
    expect(contrast(c.brand, c.bg)).toBeGreaterThanOrEqual(4.5)
  })

  it('keeps the danger colour readable as text (4.5:1), on the cards and the page as well', () => {
    ;[c.bg, c.workspace, c.surface].forEach((surface) => expect(contrast(c.danger, surface)).toBeGreaterThanOrEqual(4.5))
  })

  it('keeps the keyboard focus ring visible (3:1) on the page and on the cards', () => {
    ;[c.bg, c.workspace, c.surface].forEach((surface) => expect(contrast(c.brand, surface)).toBeGreaterThanOrEqual(3))
  })

  it('draws the border of an input so it can be seen (3:1)', () => {
    expect(contrast(c.borderInput, c.bg)).toBeGreaterThanOrEqual(3)
  })
})

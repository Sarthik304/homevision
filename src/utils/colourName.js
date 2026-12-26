import { noteText } from './paintColours'

// A colour in plain words, for someone who cannot see the swatch: "#f4f1ed" is "off-white", "#1e6fb8" is "blue".
// Rough on purpose: a handful of everyday names and "light" or "dark" where it helps, never a catalogue of shades.

function toHsl(hex) {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(hex).trim())
  if (!m) return null
  const full = m[1].length === 3 ? [...m[1]].map((c) => c + c).join('') : m[1]
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255)
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  const d = max - min
  if (d === 0) return { h: 0, s: 0, l }
  const s = d / (1 - Math.abs(2 * l - 1))
  let h
  if (max === r) h = ((g - b) / d) % 6
  else if (max === g) h = (b - r) / d + 2
  else h = (r - g) / d + 4
  return { h: (h * 60 + 360) % 360, s, l }
}

function hueName(h) {
  if (h < 15 || h >= 345) return 'red'
  if (h < 42) return 'orange'
  if (h < 68) return 'yellow'
  if (h < 165) return 'green'
  if (h < 190) return 'teal'
  if (h < 255) return 'blue'
  if (h < 290) return 'purple'
  return 'pink'
}

export default function colourName(hex) {
  const c = toHsl(hex)
  if (!c) return 'a custom colour'
  const { h, s, l } = c
  if (l >= 0.97 && s < 0.1) return 'white'
  if (l <= 0.08) return 'black'
  if (s < 0.1) return l < 0.3 ? 'dark grey' : l > 0.72 ? 'light grey' : 'grey'
  if (l >= 0.9 && s < 0.4) return 'off-white'
  const hue = hueName(h)
  // a dark orange or yellow is what people call brown; a pale one, cream or beige
  if ((hue === 'orange' || hue === 'yellow') && l < 0.45) return l < 0.25 ? 'dark brown' : 'brown'
  if ((hue === 'orange' || hue === 'yellow') && l >= 0.58 && s < 0.65) return 'beige'
  return l < 0.3 ? `dark ${hue}` : l > 0.65 ? `light ${hue}` : hue
}

// the sentence a screen reader adds after the swatch's name. A name (and code) someone wrote for the colour (see paintColours.js) is used in
// place of the rough one
export const colourDescription = (hex, note = null) => `Currently ${noteText(note) || colourName(hex)} (${String(hex).toLowerCase()})`

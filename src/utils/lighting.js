// The colour of the light in the 3D view and the walkthrough. Three choices — neutral (the original
// daylight), warm and cold — each with a daytime and a night (dark mode) version, so they combine
// with dark mode instead of replacing it.

export const LIGHT_TONES = [
  { key: 'neutral', label: 'Neutral', hint: 'Daylight, about 5500 K', swatch: '#fff3e0' },
  { key: 'warm', label: 'Warm', hint: 'Cosy, about 3000 K', swatch: '#ffa24d' },
  { key: 'cold', label: 'Cold', hint: 'Crisp, about 7500 K', swatch: '#8fbaff' },
]

export const DEFAULT_LIGHT_TONE = 'neutral'

export const isLightTone = (value) => LIGHT_TONES.some((tone) => tone.key === value)

// sky/ground: the soft ambient light from above and below; key: the sun (the only light that casts
// shadows); fill: the dim opposite light that stops the shadow side going flat black; environment:
// how strongly the reflected-room lighting map is mixed in; lamp: the light that walks with you
// indoors at night (day has none: the ceilings only shut out the night lights)
const SCENES = {
  neutral: {
    day: { sky: '#cfe3f7', ground: '#a89478', ambient: 0.6, key: '#fff3e0', keyPower: 1.2, fill: '#dbe8ff', fillPower: 0.28, environment: 0.35 },
    night: { sky: '#3a4a6b', ground: '#15151a', ambient: 0.35, key: '#aebbff', keyPower: 0.55, fill: '#6d7fff', fillPower: 0.12, environment: 0.2, lamp: '#ffe2b8' },
  },
  warm: {
    // (a cream, not an orange: a white wall under these lights comes out about (255, 220, 181) of full white, where the earlier amber
    // lights gave (255, 187, 119), which turned every wall brown)
    day: { sky: '#ffeed8', ground: '#b58a58', ambient: 0.6, key: '#ffd0a0', keyPower: 1.2, fill: '#ffe0c0', fillPower: 0.3, environment: 0.18 },
    night: { sky: '#6b4a30', ground: '#1c1410', ambient: 0.38, key: '#ffb870', keyPower: 0.6, fill: '#d98448', fillPower: 0.14, environment: 0.12, lamp: '#ffae5c' },
  },
  cold: {
    day: { sky: '#aecbff', ground: '#8493ad', ambient: 0.6, key: '#bcd6ff', keyPower: 1.2, fill: '#8fb2ff', fillPower: 0.34, environment: 0.18 },
    night: { sky: '#2f4c82', ground: '#10141c', ambient: 0.38, key: '#8fb0ff', keyPower: 0.6, fill: '#5580ff', fillPower: 0.16, environment: 0.12, lamp: '#cfe0ff' },
  },
}

export function lightingFor(tone, darkMode) {
  const scene = SCENES[isLightTone(tone) ? tone : DEFAULT_LIGHT_TONE]
  return darkMode ? scene.night : scene.day
}

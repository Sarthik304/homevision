// The light of the 3D view as one set of numbers, from what the person has chosen: the colour of the light in the Lighting menu
// (utils/lighting.js), dark mode, a time of day for the sun (utils/sunModel.js) and the Night view. With no time chosen and no night
// it is exactly the light the 3D view has always had, so nothing looks different until someone asks. Framework-free, for testing.
import { lightingFor } from './lighting'
import { daylightAt, sunDirection } from './sunModel'

export const DEFAULT_SUN_POSITION = [14, 22, 9] // where the main light has always stood: high, in front and to the right
export const DEFAULT_FILL_POSITION = [-12, 10, -8] // and the dim one on the opposite side
export const SUN_DISTANCE = 40 // metres from the middle of the house to the sun's light (it only sets the direction: a sun has no distance)

const NIGHT_BACKGROUND = '#0c1222'
const LOW_SUN_KEY = '#ff9a4d' // the colour of the sun's light near the horizon
const LOW_SUN_SKY = '#ffcf9e' // and of the sky's
const SKY_ON_BACKGROUND = 0.4 // how much of the sky's colour tints the backdrop
// how far the Lighting menu's warm or cold colour shows through at sunrise and sunset (neutral shows none, so low sun is plain orange)
const TONE_SHOWS = { neutral: 0, warm: 0.5, cold: 0.5 }

const hex = (value) => {
  const n = parseInt(value.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
// a colour between two (#rrggbb): t = 0 is `a`, t = 1 is `b`
export function mixHex(a, b, t) {
  const from = hex(a)
  const to = hex(b)
  const channel = (i) => Math.round(from[i] + (to[i] - from[i]) * t)
  return `#${[0, 1, 2].map((i) => channel(i).toString(16).padStart(2, '0')).join('')}`
}

// The colour of the light in a room that is switched on: the Lighting menu's choice (a soft white, amber, or a cool white)
export const lampColor = (tone) => lightingFor(tone, true).lamp

// -> { sky, ground, ambient, key, keyPower, fill, fillPower, environment, lamp, sunPosition, fillPosition, background, gridDark, sunOn, night }
//   tone / darkMode: the Lighting menu; minutes: the sun's time of day, or null for the light the view has always had; night: the Night
//   view; north: degrees clockwise from the top of the plan, or null when not set; workspace: the colour of the backdrop
export function sceneLight({ tone, darkMode = false, minutes = null, night = false, north = null, workspace = '#F7F7F7' }) {
  const sunOn = typeof minutes === 'number'
  const sunPosition = sunOn ? sunDirection(minutes, north).map((n) => n * SUN_DISTANCE) : DEFAULT_SUN_POSITION
  const fillPosition = sunOn ? [-sunPosition[0] * 0.3, 10, -sunPosition[2] * 0.3] : DEFAULT_FILL_POSITION // (the fill stays opposite the sun)

  if (night) {
    const base = lightingFor(tone, true)
    return {
      ...base,
      sky: mixHex(base.sky, NIGHT_BACKGROUND, 0.5),
      ambient: base.ambient * 0.7,
      keyPower: base.keyPower * 0.25, // (what is left of the sun is faint moonlight)
      fillPower: base.fillPower * 0.4,
      environment: base.environment * 0.3,
      sunPosition: DEFAULT_SUN_POSITION,
      fillPosition: DEFAULT_FILL_POSITION,
      background: NIGHT_BACKGROUND,
      gridDark: true, // (the grid is drawn in dark mode's colours at night, so it does not glare)
      sunOn: false,
      night: true,
    }
  }

  const base = lightingFor(tone, darkMode)
  const plain = { ...base, sunPosition, fillPosition, background: workspace, gridDark: false, sunOn, night: false }
  if (!sunOn || darkMode) return plain // (dark mode keeps its own dim light: only the way the sun shines, and its shadows, follow the time)

  const day = daylightAt(minutes) // 0 at the horizon, 1 at noon
  const show = TONE_SHOWS[tone] ?? 0
  const sky = mixHex(mixHex(LOW_SUN_SKY, base.sky, show), base.sky, day)
  return {
    ...plain,
    sky,
    key: mixHex(mixHex(LOW_SUN_KEY, base.key, show), base.key, day),
    keyPower: base.keyPower * (0.3 + 0.7 * day),
    ambient: base.ambient * (0.75 + 0.25 * day),
    environment: base.environment * (0.6 + 0.4 * day),
    background: mixHex(workspace, sky, SKY_ON_BACKGROUND),
  }
}

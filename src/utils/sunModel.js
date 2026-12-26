// A simple sun for the 3D view: where it stands at a time of day, and which way it shines on the plan. It is a rough guide and says so: a
// straight-line model with no date, no season and no place in it, so it can show which side of the house gets the morning or the
// afternoon sun and how long the shadows are, but it is not a sun-path calculation and nothing here should be read as one.
//   - the sun rises in the east at 6 am, is due south and at its highest at noon, and sets in the west at 6 pm (as over most of India)
//   - at noon it stands 70 degrees up; it falls smoothly to the horizon at 6 am and 6 pm
// Directions are compass bearings (degrees clockwise from north). They are only turned into a direction on the plan with the north
// the person has set; with north not set the top of the plan stands in for it (and the 3D panel says that it is not set).
// Framework-free, for testing.
import { pointName } from './compass'

export const FIRST_MINUTE = 6 * 60 // the slider runs from 6 am…
export const LAST_MINUTE = 18 * 60 // …to 6 pm
export const MINUTE_STEP = 15
export const NOON = 12 * 60

export const SUN_PRESETS = [
  { key: 'morning', label: 'Morning', minutes: 8 * 60, title: 'The sun at 8 am: low in the east, long shadows' },
  { key: 'noon', label: 'Noon', minutes: NOON, title: 'The sun at noon: high in the south, short shadows' },
  { key: 'evening', label: 'Evening', minutes: 17 * 60, title: 'The sun at 5 pm: low in the west, long shadows' },
]

const HIGHEST = 70 // degrees above the horizon at noon
const LOWEST_DRAWN = 8 // the sun is never drawn lower than this, or its shadows would run off the ground

const clamp = (value, low, high) => Math.min(high, Math.max(low, value))
const radians = (degrees) => (degrees * Math.PI) / 180

// anything kept earlier (or damaged) -> minutes after midnight in the slider's range, in whole steps; null for "no time chosen"
export function cleanMinutes(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null
  return clamp(Math.round(value / MINUTE_STEP) * MINUTE_STEP, FIRST_MINUTE, LAST_MINUTE)
}

// where the sun is at `minutes`: { azimuth (compass bearing), elevation (degrees up, as drawn), height (degrees up, before the floor) }
export function sunAt(minutes) {
  const along = clamp((minutes - FIRST_MINUTE) / (LAST_MINUTE - FIRST_MINUTE), 0, 1) // 0 at sunrise, 1 at sunset
  const height = HIGHEST * Math.sin(Math.PI * along)
  return { azimuth: 90 + 180 * along, elevation: Math.max(LOWEST_DRAWN, height), height }
}

// How much of the day's light is there: 0 with the sun at the horizon, 1 at noon. The brightness and the colour of the light follow it.
export const daylightAt = (minutes) => clamp(Math.sin(radians(sunAt(minutes).height)) / Math.sin(radians(HIGHEST)), 0, 1)

// The way from the house to the sun, as a unit vector in the 3D scene (x across the plan, z down it, y up). `north` is degrees clockwise
// from the top of the plan, or null when it is not set (the top of the plan then stands in for north).
export function sunDirection(minutes, north = null) {
  const { azimuth, elevation } = sunAt(minutes)
  const onPlan = radians(azimuth + (typeof north === 'number' && Number.isFinite(north) ? north : 0)) // clockwise from the top of the plan
  const flat = Math.cos(radians(elevation))
  return [Math.sin(onPlan) * flat, Math.sin(radians(elevation)), -Math.cos(onPlan) * flat]
}

// 8:30 am, 12:00 pm, 5:15 pm
export function timeLabel(minutes) {
  const whole = Math.round(minutes)
  const hour = Math.floor(whole / 60)
  const minute = whole % 60
  const shown = hour % 12 === 0 ? 12 : hour % 12
  return `${shown}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'am' : 'pm'}`
}

// "morning", "around noon", "afternoon", "evening": the part of the day, for a screen reader and the line under the slider
export function partOfDay(minutes) {
  if (minutes < 11 * 60) return 'morning'
  if (minutes <= 13 * 60) return 'around noon'
  if (minutes < 16 * 60 + 30) return 'afternoon'
  return 'evening'
}

// "The sun is in the south-east, 35° up." Only said when north is set: without it a compass direction would be made up.
export function sunWords(minutes, north) {
  if (typeof north !== 'number' || !Number.isFinite(north)) return null
  const { azimuth, elevation } = sunAt(minutes)
  return `The sun is in the ${pointName(azimuth)}, ${Math.round(elevation)}° up.`
}

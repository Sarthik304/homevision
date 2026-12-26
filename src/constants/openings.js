// The doors and windows people ask for by name, with the sizes they usually come in. Sizes are whole numbers of the unit
// the plan is in (a bedroom door is 3 ft, or 0.9 m, and never 0.9144 of anything), the way constants/roomKinds.js does it.
import { METERS_PER_FOOT, roundDisplayLength } from '../utils/units'

// how far up the wall a window starts when nothing else is said: 3 ft
export const DEFAULT_SILL = 0.9

// how high a door is: every door is this tall (the plan has no door height of its own)
export const DOOR_HEIGHT = 2.1

export const DOOR_PRESETS = [
  { key: 'main', label: 'Main door', metres: { width: 1 }, feet: { width: 3.5 } },
  { key: 'bedroom', label: 'Bedroom door', metres: { width: 0.9 }, feet: { width: 3 } },
  { key: 'toilet', label: 'Toilet door', metres: { width: 0.75 }, feet: { width: 2.5 } },
  // an opening through the wall with no door in it, for rooms that run into each other: nothing swings, nothing blocks you
  { key: 'open', label: 'Open doorway', metres: { width: 1.2 }, feet: { width: 4 }, doorless: true },
]

export const WINDOW_PRESETS = [
  { key: 'standard', label: 'Window', metres: { width: 1.2, height: 1.2, sill: 0.9 }, feet: { width: 4, height: 4, sill: 3 } },
  { key: 'sliding', label: 'Sliding window', metres: { width: 1.8, height: 1.2, sill: 0.9 }, feet: { width: 6, height: 4, sill: 3 } },
  // down to the floor, like a door onto a balcony
  { key: 'french', label: 'French window', metres: { width: 1.5, height: 2.1, sill: 0 }, feet: { width: 5, height: 7, sill: 0 } },
]

// a doorway with no door in it: an opening in the wall and that is all (no leaf, no swing drawn, nothing to open or bump into)
export const isDoorless = (door) => Boolean(DOOR_PRESETS.find((p) => p.key === door?.preset)?.doorless)

// the preset called `key` among `presets`, or undefined
export const presetNamed = (presets, key) => presets.find((p) => p.key === key)

// { width, height?, sill? } in metres of this preset, for a plan shown in `unit`
export function presetSize(preset, unit) {
  if (unit === 'm') return preset.metres
  return Object.fromEntries(Object.entries(preset.feet).map(([field, feet]) => [field, feet * METERS_PER_FOOT]))
}

// the fields a new door or window of this preset starts with (none for a name nobody knows: the plain defaults apply)
export function doorFields(key, unit) {
  const preset = presetNamed(DOOR_PRESETS, key)
  return preset ? { preset: key, width: presetSize(preset, unit).width } : {}
}

export function windowFields(key, unit) {
  const preset = presetNamed(WINDOW_PRESETS, key)
  return preset ? { preset: key, ...presetSize(preset, unit) } : {}
}

const show = (meters, unit) => roundDisplayLength(meters, unit, 1)

// "Main door · 3.5 ft" / "Sliding window · 6 × 4 ft": what a preset is called in a list, with its size
export function presetText(preset, unit, tall = false) {
  const { width, height } = presetSize(preset, unit)
  return `${preset.label} · ${tall ? `${show(width, unit)} × ${show(height, unit)}` : show(width, unit)} ${unit}`
}

// what a door or window on the plan is called: its preset's name, or nothing for one that was added before there were any
export const presetLabel = (presets, item) => presetNamed(presets, item.preset)?.label ?? null

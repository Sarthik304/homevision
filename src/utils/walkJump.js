// Jumping and standing on furniture in the walkthrough: the up-and-down half of walking. Heights are metres above the ground
// floor; "feet" is the height of the walker's feet. Framework-free, for testing.
import { WALL_HEIGHT, levelElevation } from '../constants/levels'
import { blocksFloor } from './furnitureMount'
import { EYE_HEIGHT, STEP_UP, furnitureCorners, furnitureTop } from './walkGeometry'

export const GRAVITY = 16 // m/s²: a game's, not the real 9.8, which would hang in the air for most of a second
export const JUMP_SPEED = 5.6 // m/s straight up: about a metre off the floor, enough to land on a sofa, a bed, a table or a counter
export const JUMP_BUFFER = 0.12 // seconds: a jump asked for just before landing still happens as you land
export const MIN_HEADROOM = 1 // metres: feet can get no nearer the ceiling than this (above it you would be crouching under it)
export const EYE_GAP = 0.15 // metres: how far under the ceiling the eyes are kept
const EDGE_GRACE = 0.08 // metres: how far past a piece's edge the middle of your feet still counts as on it
const SETTLED = 0.001

// Every piece of furniture someone can stand on, as a flat top: where it reaches (`top`) and its footprint, a rectangle given by
// a corner, its two unit sides and their lengths. Only pieces that stand on the floor and are in the way (not a rug, a person for
// scale, a gate, or something fixed to the wall or ceiling); a column goes from floor to ceiling, so it is not stood on.
export function buildPlatforms(rooms) {
  const platforms = []
  rooms.forEach((room) => {
    ;(room.furniture ?? []).forEach((item) => {
      const top = furnitureTop(room, item)
      if (top === undefined || !blocksFloor(item.type)) return
      const [a, b, , d] = furnitureCorners(room, item)
      const w = Math.hypot(b.x - a.x, b.z - a.z)
      const depth = Math.hypot(d.x - a.x, d.z - a.z)
      if (w < 1e-6 || depth < 1e-6) return
      platforms.push({ top, x: a.x, z: a.z, ux: (b.x - a.x) / w, uz: (b.z - a.z) / w, vx: (d.x - a.x) / depth, vz: (d.z - a.z) / depth, w, d: depth })
    })
  })
  return platforms
}

// where the ceiling is over someone on the floor `level`
export const ceilingOver = (level) => levelElevation(level) + WALL_HEIGHT

// The top of the highest piece under (x, z) that feet at height `feet` can be on: within a step of the feet, and with room to stand
// under `ceiling`. null when there is none.
export function platformTopAt(platforms, x, z, feet, ceiling) {
  let best = null
  for (const p of platforms) {
    if (p.top > feet + STEP_UP || p.top > ceiling - MIN_HEADROOM || (best !== null && p.top <= best)) continue
    const along = (x - p.x) * p.ux + (z - p.z) * p.uz
    const across = (x - p.x) * p.vx + (z - p.z) * p.vz
    if (along >= -EDGE_GRACE && along <= p.w + EDGE_GRACE && across >= -EDGE_GRACE && across <= p.d + EDGE_GRACE) best = p.top
  }
  return best
}

// How high the eyes are: a head's height above the feet, kept under the ceiling (on a tall piece you are ducking).
// `ceiling` is Infinity on a flight of stairs, which goes up through the floor above.
export const eyeHeightAt = (feet, ceiling) => Math.min(feet + EYE_HEIGHT, ceiling - EYE_GAP)

// One frame of going up and down. `state` is { y (feet), vy (upward speed), air (off the ground), perch (standing on furniture) };
// `floor` is the ground under the walker (the floor, or a flight of stairs), `platform` the top of the furniture under them (or
// null), `ceiling` where the ceiling is, `ease` how much of the way to glide to a new ground this frame (0…1), and `jump` asks to
// leave the ground. Walking off the edge of a piece of furniture is a fall; everything else on the ground glides, as stairs do.
export function stepVertical(state, { floor, platform, ceiling, dt, ease, jump = false }) {
  const support = platform !== null && platform > floor + SETTLED ? platform : floor
  const perched = support > floor
  let { y, vy, air } = state
  if (!air) {
    if (jump) {
      air = true
      vy = JUMP_SPEED
    } else if (state.perch && support < y - STEP_UP) {
      air = true // stepped off something tall: fall
      vy = 0
    } else {
      const next = y + (support - y) * ease
      return { y: Math.abs(support - next) < SETTLED ? support : next, vy: 0, air: false, perch: perched }
    }
  }
  vy -= GRAVITY * dt
  y += vy * dt
  const reach = Math.max(ceiling - MIN_HEADROOM, state.y) // (never pushed down by a ceiling you are already past, on a flight of stairs)
  if (y > reach) {
    y = reach
    vy = Math.min(vy, 0)
  }
  if (vy <= 0 && y <= support) return { y: support, vy: 0, air: false, perch: perched }
  return { y, vy, air: true, perch: false }
}

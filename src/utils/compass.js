// Compass directions for the hints (daylight.js, vastu.js). North is a whole number of degrees clockwise from the top of the plan
// and is only ever what the person set (see planKey.js): nothing here works without it, and nothing here guesses it.

export const POINTS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west']

const mod360 = (degrees) => ((degrees % 360) + 360) % 360

// the direction of a step of (dx, dy) on the plan (x to the right, y down the page), in degrees clockwise from the top of the plan
export const planAngle = (dx, dy) => mod360((Math.atan2(dx, -dy) * 180) / Math.PI)

// a direction on the plan (degrees clockwise from the top of it) -> degrees clockwise from north, for a plan whose north points `north`
export const bearingFrom = (angle, north) => mod360(angle - north)

// the eighth of the compass a bearing falls in (0 = north, 1 = north-east … 7 = north-west)
export const pointOf = (bearing) => Math.round(mod360(bearing) / 45) % 8

// "south-east" for a bearing
export const pointName = (bearing) => POINTS[pointOf(bearing)]

// which of the eight directions a direction on the plan faces: the name, or null when north is not set (it is never assumed)
export function facingName(angle, north) {
  if (typeof north !== 'number' || !Number.isFinite(north)) return null
  return pointName(bearingFrom(angle, north))
}

// "east and south", "north, east and south": a list for a sentence
export function joinWords(words) {
  if (words.length <= 1) return words.join('')
  return `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`
}

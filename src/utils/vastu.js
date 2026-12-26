// The optional Vastu checks. Vastu is a traditional Indian way of thinking about where things go in a home. It is a belief and a
// custom, not a building rule: nobody checks a plan against it, families and Vastu advisers do not all agree, and what is written
// here is only a few of the commonest suggestions. They are shown only when the person asks for them (off by default), they say
// "matches" or "differs" and nothing more, and nothing in the plan is blocked or changed because of them. They need north, which
// is only ever what the person set (see compass.js), and are worked out from the plan each time: nothing here is saved with it,
// printed or exported. Framework-free, for testing; VastuCard.jsx shows it.
//
// Where a room is: the house is cut into nine equal parts (three by three, lined up with the compass, not the page) and a room is
// in the part its middle falls in. The main entrance is the way its door faces.
import { levelOf } from '../constants/levels'
import { pointName, bearingFrom } from './compass'
import { outlineOf, outsideOf } from './outsideOpenings'
import { isMasterBedroom, roomUseOf } from './roomUse'

const GRID = [
  ['north-west', 'north', 'north-east'],
  ['west', 'centre', 'east'],
  ['south-west', 'south', 'south-east'],
]
const THIRD = 1 / 3
const FLAT = 0.5 // metres: a house flatter than this one way is not divided that way

// the middle of a polygon (the average of its area), or of its corners when it has no area
function centreOf(points) {
  let area = 0
  let x = 0
  let y = 0
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length]
    const cross = p.x * q.y - q.x * p.y
    area += cross
    x += (p.x + q.x) * cross
    y += (p.y + q.y) * cross
  })
  if (Math.abs(area) < 1e-9) return { x: points.reduce((s, p) => s + p.x, 0) / points.length, y: points.reduce((s, p) => s + p.y, 0) / points.length }
  return { x: x / (3 * area), y: y / (3 * area) }
}

// -> (point on the plan) => the name of the ninth of the house it is in ('north-east', 'centre'…), for a plan whose north points `north` degrees clockwise from its top
function zonesOf(rooms, north) {
  const turn = (north * Math.PI) / 180
  const toNorth = { x: Math.sin(turn), y: -Math.cos(turn) } // the way north points on the page
  const toEast = { x: Math.cos(turn), y: Math.sin(turn) }
  const across = (p) => ({ e: p.x * toEast.x + p.y * toEast.y, n: p.x * toNorth.x + p.y * toNorth.y })
  const corners = rooms.flatMap(outlineOf).map(across)
  const span = (key) => [Math.min(...corners.map((c) => c[key])), Math.max(...corners.map((c) => c[key]))]
  const [e0, e1] = span('e')
  const [n0, n1] = span('n')
  const part = (value, lo, hi) => {
    if (hi - lo < FLAT) return 1
    const share = (value - lo) / (hi - lo)
    return share < THIRD ? 0 : share > 1 - THIRD ? 2 : 1
  }
  return (p) => {
    const { e, n } = across(p)
    return GRID[2 - part(n, n0, n1)][part(e, e0, e1)]
  }
}

// the door that is the main entrance, as { door, room } or a reason there is none: a door whose type is "Main door", else the only
// door on the ground floor that leads out to the open (a door to a deck or a balcony does not count)
function entranceOf(rooms, outside) {
  const doors = rooms.flatMap((room) => (outside.get(room.id)?.doors ?? []).map((door) => ({ door, room })))
  const marked = doors.filter(({ door }) => door.item.preset === 'main').sort((a, b) => levelOf(a.room) - levelOf(b.room))
  if (marked.length > 0) return marked[0]
  const ground = Math.min(...rooms.map(levelOf))
  const open = doors.filter(({ door, room }) => door.beyond === 'ground' && levelOf(room) === ground)
  if (open.length === 1) return open[0]
  return { reason: open.length === 0 ? 'No door on the plan leads out of the house yet.' : 'More than one door leads outside and none is marked as the main door. Change one door\u2019s type to Main door to check this.' }
}

const list = (names) => names.join(', ')

// one check about where some rooms are: they match when every one of them is in one of the `allowed` parts
function whereCheck(base, rooms, zoneOf, missing) {
  if (rooms.length === 0) return { ...base, state: 'none', lines: [missing] }
  const found = rooms.map((room) => ({ room, zone: zoneOf(centreOf(outlineOf(room))) }))
  return {
    ...base,
    state: found.every(({ zone }) => base.allowed.includes(zone)) ? 'matches' : 'differs',
    lines: found.map(({ room, zone }) => `${room.name} is in the ${zone === 'centre' ? 'centre of the house' : zone}.`),
  }
}

// -> { state: 'needs-north' | 'empty' | 'ready', checks: [{ key, title, wants, why, state: 'matches' | 'differs' | 'none', lines }] }
//   needs-north: north has not been set, so nothing can be said (and nothing is guessed)
//   empty:       there are no rooms yet
//   `state` of a check is 'none' when the plan has nothing to check it with (no pooja room, no door marked as the main one…): `lines` then says so
export function vastuChecks(rooms, northSetting = null) {
  const north = typeof northSetting === 'number' && Number.isFinite(northSetting) ? northSetting : null
  if (north === null) return { state: 'needs-north', checks: [] }
  if (rooms.length === 0) return { state: 'empty', checks: [] }
  const zoneOf = zonesOf(rooms, north)
  const outside = outsideOf(rooms)
  const withUse = (use) => rooms.filter((room) => roomUseOf(room) === use)

  const checks = [
    whereCheck(
      { key: 'kitchen', title: 'Kitchen', wants: 'South-east (some also accept north-west)', why: 'Traditionally the corner of fire, where cooking is placed.', allowed: ['south-east', 'north-west'] },
      withUse('kitchen'),
      zoneOf,
      'There is no kitchen on the plan yet.'
    ),
    whereCheck(
      { key: 'pooja', title: 'Pooja room', wants: 'North-east (north or east are also accepted)', why: 'Traditionally the calm, bright corner that the morning sun reaches first.', allowed: ['north-east', 'north', 'east'] },
      withUse('pooja'),
      zoneOf,
      'There is no pooja room on the plan. Name a room Pooja to check this.'
    ),
  ]

  const entrance = entranceOf(rooms, outside)
  const entranceBase = { key: 'entrance', title: 'Main entrance', wants: 'Facing north, north-east or east', why: 'Traditionally the main door faces one of the directions the morning light comes from.' }
  if (entrance.reason) checks.push({ ...entranceBase, state: 'none', lines: [entrance.reason] })
  else {
    const facing = pointName(bearingFrom(entrance.door.angle, north))
    checks.push({ ...entranceBase, state: ['north', 'north-east', 'east'].includes(facing) ? 'matches' : 'differs', lines: [`The main door (${entrance.room.name}) faces ${facing}.`] })
  }

  checks.push(
    whereCheck(
      { key: 'master', title: 'Master bedroom', wants: 'South-west', why: 'Traditionally the settled, steady corner of the house.', allowed: ['south-west'] },
      rooms.filter(isMasterBedroom),
      zoneOf,
      'No bedroom is called Master bedroom. Give one that name to check this.'
    )
  )

  const toilets = withUse('bathroom')
  const toiletBase = { key: 'toilet', title: 'Toilets and bathrooms', wants: 'Not in the north-east', why: 'Traditionally kept out of the north-east, which is for the pooja corner.' }
  if (toilets.length === 0) checks.push({ ...toiletBase, state: 'none', lines: ['There is no toilet or bathroom on the plan yet.'] })
  else {
    const inCorner = toilets.filter((room) => zoneOf(centreOf(outlineOf(room))) === 'north-east')
    checks.push(
      inCorner.length === 0
        ? { ...toiletBase, state: 'matches', lines: [toilets.length === 1 ? `${toilets[0].name} is not in the north-east.` : `None of the ${toilets.length} (${list(toilets.map((room) => room.name))}) is in the north-east.`] }
        : { ...toiletBase, state: 'differs', lines: inCorner.map((room) => `${room.name} is in the north-east.`) }
    )
  }
  return { state: 'ready', checks }
}

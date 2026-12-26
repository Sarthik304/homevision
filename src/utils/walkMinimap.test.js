import { describe, expect, it } from 'vitest'
import { INITIAL_ROOMS } from '../constants/initialLayout'
import { drawMinimap, minimapLayout, roomOnMap } from './walkMinimap'

const room = (overrides) => ({ id: 1, name: 'Room', x: 0, y: 0, width: 10, height: 5, rotation: 0, floorColor: '#c8a882', ...overrides })
const COLOR = { bg: '#fff', text: '#000', brand: '#0058a3', surface: '#eee' }

describe('minimapLayout', () => {
  it('fits the floor into the box, whatever its shape, keeping its proportions', () => {
    const layout = minimapLayout([room()], 0, { maxWidth: 150, maxHeight: 120 })
    expect(layout.width).toBeLessThanOrEqual(150)
    expect(layout.height).toBeLessThanOrEqual(120)
    expect(layout.width / layout.height).toBeGreaterThan(1.7) // (10 × 5 metres, plus the margin)
    const tall = minimapLayout([room({ width: 4, height: 12 })], 0, { maxWidth: 150, maxHeight: 120 })
    expect(tall.height).toBeGreaterThan(tall.width)
    expect(tall.height).toBeLessThanOrEqual(120)
  })

  it('draws only the floor asked for, and is null for a floor with no rooms', () => {
    const rooms = [room({ id: 1 }), room({ id: 2, level: 1 })]
    expect(minimapLayout(rooms, 1, { maxWidth: 100, maxHeight: 100 }).rooms.map((r) => r.id)).toEqual([2])
    expect(minimapLayout(rooms, 2, { maxWidth: 100, maxHeight: 100 })).toBeNull()
    expect(minimapLayout([], 0, { maxWidth: 100, maxHeight: 100 })).toBeNull()
  })

  it('turns a spot in the house into a spot on the map and back', () => {
    const layout = minimapLayout(INITIAL_ROOMS, 0, { maxWidth: 240, maxHeight: 170 })
    const [px, py] = layout.toMap(6, 3)
    const back = layout.toHouse(px, py)
    expect(back.x).toBeCloseTo(6, 6)
    expect(back.z).toBeCloseTo(3, 6)
    // the top-left of the house is at the margin, the bottom-right is at the margin from the far corner
    const [left, top] = layout.toMap(0, 0)
    expect(left).toBeCloseTo(6)
    expect(top).toBeCloseTo(6)
    const [right, bottom] = layout.toMap(13.2, 7.92)
    expect(right).toBeLessThanOrEqual(layout.width - 5)
    expect(bottom).toBeLessThanOrEqual(layout.height - 5)
  })

  it('gives each room its outline and floor colour', () => {
    const layout = minimapLayout([room({ floorColor: '#112233' })], 0, { maxWidth: 100, maxHeight: 100 })
    expect(layout.rooms[0].points).toHaveLength(4)
    expect(layout.rooms[0].fill).toBe('#112233')
  })
})

describe('roomOnMap', () => {
  it('finds the room under a tap on the map', () => {
    const rooms = [room({ id: 1, name: 'Left', width: 5 }), room({ id: 2, name: 'Right', x: 5, width: 5 })]
    const layout = minimapLayout(rooms, 0, { maxWidth: 200, maxHeight: 100 })
    const [leftX, leftY] = layout.toMap(2, 2)
    const [rightX, rightY] = layout.toMap(8, 2)
    expect(roomOnMap(layout, rooms, 0, leftX, leftY).name).toBe('Left')
    expect(roomOnMap(layout, rooms, 0, rightX, rightY).name).toBe('Right')
    expect(roomOnMap(layout, rooms, 0, 0, 0)).toBeNull() // (the margin, well outside every room)
  })
})

// a canvas context that writes down what it is asked to do
function recorder() {
  const calls = []
  const ctx = new Proxy({}, {
    get: (target, name) => (name in target ? target[name] : (...args) => calls.push([name, ...args])),
    set: (target, name, value) => {
      target[name] = value
      calls.push(['set ' + name, value])
      return true
    },
  })
  return { ctx, calls }
}

describe('drawMinimap', () => {
  const layout = minimapLayout([room({ id: 1 }), room({ id: 2, x: 10, width: 5 })], 0, { maxWidth: 200, maxHeight: 100 })

  it('fills every room and picks out the one you are in', () => {
    const { ctx, calls } = recorder()
    drawMinimap(ctx, layout, { you: null, currentRoomId: 2, color: COLOR })
    expect(calls.filter(([name]) => name === 'fill')).toHaveLength(3) // two rooms and the tint over the one you are in
    expect(calls.filter(([name]) => name === 'arc')).toHaveLength(0) // (nobody on the map yet)
    expect(calls).toContainEqual(['set strokeStyle', COLOR.brand])
  })

  it('puts you on the map as a dot, with a cone for the way you face', () => {
    const { ctx, calls } = recorder()
    drawMinimap(ctx, layout, { you: { x: 5, z: 2.5, yaw: 0 }, currentRoomId: 1, color: COLOR })
    const [px, py] = layout.toMap(5, 2.5)
    const arcs = calls.filter(([name]) => name === 'arc')
    expect(arcs).toHaveLength(2) // the cone and the dot
    expect(arcs[1].slice(1, 4)).toEqual([px, py, 4.5])
    // yaw 0 faces -Z: up the map, so the cone is centred on straight up (-π/2)
    const [, , , , from, to] = arcs[0]
    expect((from + to) / 2).toBeCloseTo(-Math.PI / 2)
  })

  it('turns the cone as you turn', () => {
    const cone = (yaw) => {
      const { ctx, calls } = recorder()
      drawMinimap(ctx, layout, { you: { x: 5, z: 2.5, yaw }, currentRoomId: 1, color: COLOR })
      const [, , , , from, to] = calls.find(([name]) => name === 'arc')
      return (from + to) / 2
    }
    const direction = (yaw) => ({ x: Math.cos(cone(yaw)), y: Math.sin(cone(yaw)) }) // (the way the cone points on the map: x right, y down)
    expect(direction(Math.PI / 2).x).toBeCloseTo(-1) // facing -X: left
    expect(direction(-Math.PI / 2).x).toBeCloseTo(1) // facing +X: right
    expect(direction(Math.PI).y).toBeCloseTo(1) // facing +Z: down
    expect(direction(0).y).toBeCloseTo(-1) // facing -Z: up
  })
})

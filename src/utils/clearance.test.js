import { describe, expect, it } from 'vitest'
import { doorZone, footprint, furnitureInTheWay, inTheWayText } from './clearance'
import { INITIAL_ROOMS } from '../constants/initialLayout'
import { TEMPLATE_CARDS, buildTemplate } from '../constants/templates'

const room = (fields) => ({ width: 4, height: 3, doors: [], furniture: [], ...fields })
const door = (wall, offset, width = 0.9, extra = {}) => ({ id: `d-${wall}`, wall, offset, width, ...extra })
const piece = (x, y, width, depth, rotation = 0, id = 'f1') => ({ id, label: 'Sofa', x, y, width, depth, rotation })

describe('footprint', () => {
  it('is the four corners of the piece, turned about its middle', () => {
    const upright = footprint(piece(1, 1, 2, 1))
    expect(upright[0]).toEqual({ x: 1, y: 1 })
    expect(upright[2]).toEqual({ x: 3, y: 2 })
    const turned = footprint(piece(1, 1, 2, 1, 90)) // centre (2, 1.5): now 1 wide and 2 tall
    const xs = turned.map((p) => p.x)
    const ys = turned.map((p) => p.y)
    expect(Math.min(...xs)).toBeCloseTo(1.5)
    expect(Math.max(...xs)).toBeCloseTo(2.5)
    expect(Math.min(...ys)).toBeCloseTo(0.5)
    expect(Math.max(...ys)).toBeCloseTo(2.5)
  })
})

describe('doorZone', () => {
  it('is the patch in front of a door, as deep as the door is wide, on each of the four walls', () => {
    const r = room()
    const top = doorZone(r, door('top', 0.5))
    expect(top).toMatchObject({ x: 1.55, y: 0, h: 0.9 })
    expect(top.w).toBeCloseTo(0.9)
    const bottom = doorZone(r, door('bottom', 0.5))
    expect(bottom.y).toBeCloseTo(2.1)
    const left = doorZone(r, door('left', 0.5))
    expect(left).toMatchObject({ x: 0, w: 0.9 })
    expect(left.h).toBeCloseTo(0.9)
    expect(left.y).toBeCloseTo(1.05)
    const right = doorZone(r, door('right', 0.5))
    expect(right.x).toBeCloseTo(3.1)
  })

  it('is no deeper than a metre for a wide opening, which is a double or sliding door rather than one huge leaf', () => {
    const zone = doorZone(room({ width: 6 }), door('top', 0.5, 1.8))
    expect(zone.w).toBeCloseTo(1.8)
    expect(zone.h).toBe(1)
  })

  it('is only a walkway deep for a doorway with no door in it, as there is no leaf to swing', () => {
    const zone = doorZone(room(), door('top', 0.5, 1.2, { preset: 'open' }))
    expect(zone.w).toBeCloseTo(1.2)
    expect(zone.h).toBeCloseTo(0.9)
  })

  it('is nothing for a wall of any other kind', () => {
    expect(doorZone(room(), door('notchH', 0.5))).toBeNull()
  })
})

describe('furnitureInTheWay', () => {
  const withDoor = (extra = {}) => room({ doors: [door('top', 0.5, 0.9, extra)] })

  it('names the door a piece stands in front of', () => {
    const r = { ...withDoor({ preset: 'main' }), furniture: [piece(1.6, 0.2, 1, 0.5)] }
    const found = furnitureInTheWay(r)
    expect(found.get('f1')).toEqual([{ id: 'd-top', name: 'Main door' }])
  })

  it('leaves a piece elsewhere in the room alone', () => {
    const r = { ...withDoor(), furniture: [piece(0.2, 1.8, 1, 0.5)] }
    expect(furnitureInTheWay(r).size).toBe(0)
  })

  it('does not count a piece that only touches the patch', () => {
    const r = { ...withDoor(), furniture: [piece(1.6, 0.9, 1, 0.5)] } // starts exactly where the 0.9 m patch ends
    expect(furnitureInTheWay(r).size).toBe(0)
  })

  it('goes by the piece\'s turn: a long piece turned away from the doorway clears it', () => {
    const along = { ...withDoor(), furniture: [piece(1.0, 1.0, 2.4, 0.3)] } // across the middle, below the patch
    expect(furnitureInTheWay(along).size).toBe(0)
    // standing on end at the same middle, it reaches up into the patch
    const onEnd = { ...withDoor(), furniture: [piece(1.0, 1.0, 2.4, 0.3, 90)] }
    expect(furnitureInTheWay(onEnd).has('f1')).toBe(true)
  })

  it('handles a piece turned at an angle (its corner reaches in, though its box does not)', () => {
    // a 1 x 1 square turned 45 degrees has a diamond outline: its box overlaps the patch's corner, the diamond does not
    const r = { ...withDoor(), furniture: [piece(0.35, 0.8, 1, 1, 45)] }
    expect(furnitureInTheWay(r).size).toBe(0)
    const reaching = { ...withDoor(), furniture: [piece(0.9, 0.6, 1, 1, 45)] }
    expect(furnitureInTheWay(reaching).has('f1')).toBe(true)
  })

  it('names a doorway with no kind, and lists several doors', () => {
    const r = room({ doors: [door('top', 0.5), { ...door('left', 0.5, 1.2, { preset: 'open' }), id: 'd2' }], furniture: [piece(0.5, 0.3, 2.2, 1.2)] })
    const found = furnitureInTheWay(r).get('f1')
    expect(found.map((d) => d.name)).toEqual(['doorway', 'Open doorway'])
  })

  it('does not call a ceiling fan above the door, or an AC or curtain on the wall beside it, in the way', () => {
    const patch = piece(1.55, 0.1, 0.9, 0.5)
    ;['ceiling-fan', 'ceiling-light', 'split-ac', 'curtain', 'geyser'].forEach((type) => {
      expect(furnitureInTheWay({ ...withDoor(), furniture: [{ ...patch, type }] }).size).toBe(0)
    })
    ;['washing-machine', 'wardrobe', 'hoverboard'].forEach((type) => {
      expect(furnitureInTheWay({ ...withDoor(), furniture: [{ ...patch, type }] }).size).toBe(1)
    })
  })

  it('does not judge rooms that are not rectangles', () => {
    const r = { ...withDoor(), shape: 'L', furniture: [piece(1.6, 0.2, 1, 0.5)] }
    expect(furnitureInTheWay(r).size).toBe(0)
  })
})

describe('inTheWayText', () => {
  it('reads as a sentence', () => {
    expect(inTheWayText([{ id: 'a', name: 'Main door' }])).toBe('In the way of the Main door.')
    expect(inTheWayText([{ id: 'a', name: 'doorway' }])).toBe('In the way of a doorway.')
    expect(inTheWayText([{ id: 'a', name: 'doorway' }, { id: 'b', name: 'Bedroom door' }, { id: 'c', name: 'Toilet door' }])).toBe('In the way of a doorway, the Bedroom door and the Toilet door.')
  })
})

describe('the homes we hand people', () => {
  // a warning on the first screen would look like a bug: what we place ourselves must not be in the way of a door
  it('the sample home has nothing in front of a door', () => {
    INITIAL_ROOMS.forEach((r) => expect([r.name, [...furnitureInTheWay(r).keys()]]).toEqual([r.name, []]))
  })

  it.each(TEMPLATE_CARDS.map((c) => c.key))('the %s home has nothing in front of a door', (key) => {
    buildTemplate(key).forEach((r) => expect([r.name, [...furnitureInTheWay(r).keys()]]).toEqual([r.name, []]))
  })

describe('people for scale, and things you walk through', () => {
  it('are not in the way of a door, though a sofa in the same place is', () => {
    const r = room({ doors: [door('top', 0.5)] })
    const at = (type) => ({ ...piece(1.5, 0.1, 1, 0.4), type })
    expect(furnitureInTheWay({ ...r, furniture: [at('sofa')] }).size).toBe(1)
    expect(furnitureInTheWay({ ...r, furniture: [at('person-adult')] }).size).toBe(0)
    expect(furnitureInTheWay({ ...r, furniture: [at('gate')] }).size).toBe(0)
    expect(furnitureInTheWay({ ...r, furniture: [at('custom')] }).size).toBe(1)
  })
})

})

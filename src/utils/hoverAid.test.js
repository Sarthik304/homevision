// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { hoverAid, NO_POINTS, outOfRoom, overFurniture, overRoom, overWall } from './hoverAid'

// stand-ins for the Konva shapes: just what the highlight asks of them
function fakeAid() {
  let shown = false
  let pts = []
  const layer = { batchDraw: vi.fn() }
  return {
    layer,
    visible: (v) => (v === undefined ? shown : void (shown = v)),
    points: (p) => (p === undefined ? pts : void (pts = p)),
    getLayer: () => layer,
  }
}
// a shape whose own pixels are the layer's, moved by (dx, dy)
const placed = (props = {}, dx = 0, dy = 0) => ({
  getAbsoluteTransform: () => ({ point: ({ x, y }) => ({ x: x + dx, y: y + dy }) }),
  getAttr: (name) => props[name],
  width: () => props.w ?? 0,
  height: () => props.h ?? 0,
  getRelativePointerPosition: () => props.pointer ?? null,
  getChildren: () => props.children ?? [],
  className: props.className,
  points: () => props.points ?? [],
})

const mouse = (extra = {}) => ({ evt: { pointerType: 'mouse' }, ...extra })
let aid

function hoverCapable(yes) {
  window.matchMedia = vi.fn().mockReturnValue({ matches: yes })
}

beforeEach(() => {
  aid = fakeAid()
  hoverAid.attach(aid)
  hoverCapable(true)
})

afterEach(() => {
  hoverAid.detach(aid)
})

describe('the highlight', () => {
  it('shows over the points it is given, placed on the layer', () => {
    hoverAid.show(placed({}, 10, 20), [0, 0, 5, 0, 5, 5], 'k')
    expect(aid.visible()).toBe(true)
    expect(aid.points()).toEqual([10, 20, 15, 20, 15, 25])
    expect(aid.layer.batchDraw).toHaveBeenCalled()
  })

  it('does not redraw when the mouse moves about on the same thing', () => {
    const node = placed()
    hoverAid.show(node, [0, 0, 5, 0, 5, 5], 'k')
    aid.layer.batchDraw.mockClear()
    hoverAid.show(node, [0, 0, 5, 0, 5, 5], 'k')
    expect(aid.layer.batchDraw).not.toHaveBeenCalled()
    hoverAid.show(node, [0, 0, 6, 0, 6, 6], 'other')
    expect(aid.layer.batchDraw).toHaveBeenCalledTimes(1)
  })

  it('ends with no points at all, so nothing of it can reach a saved picture', () => {
    hoverAid.show(placed(), [0, 0, 5, 0, 5, 5], 'k')
    hoverAid.hide()
    expect(aid.visible()).toBe(false)
    expect(aid.points()).toBe(NO_POINTS)
    expect(aid.points()).toHaveLength(0)
  })

  it('shows again after it was hidden, for the same thing', () => {
    const node = placed()
    hoverAid.show(node, [0, 0, 5, 0, 5, 5], 'k')
    hoverAid.hide()
    hoverAid.show(node, [0, 0, 5, 0, 5, 5], 'k')
    expect(aid.visible()).toBe(true)
  })

  it('ignores a shape with fewer than three corners, and does nothing with no highlight attached', () => {
    hoverAid.show(placed(), [0, 0, 5, 0], 'k')
    expect(aid.visible()).toBe(false)
    hoverAid.detach(aid)
    expect(() => hoverAid.show(placed(), [0, 0, 5, 0, 5, 5], 'k')).not.toThrow()
    expect(() => hoverAid.hide()).not.toThrow()
  })
})

describe('over a room', () => {
  const group = (floor) => placed({ children: [floor] }, 40, 40)

  it('lights up the floor, a Rect or a drawn outline', () => {
    const rect = placed({ w: 100, h: 60, className: 'Rect' })
    rect.className = 'Rect'
    overRoom(mouse({ currentTarget: group(rect), target: placed() }), 1, false)
    expect(aid.points()).toHaveLength(8)
    expect(aid.points().slice(0, 2)).toEqual([40, 40])

    outOfRoom()
    const outline = placed({ points: [0, 0, 80, 0, 80, 40, 40, 40, 40, 80, 0, 80] })
    outline.className = 'Line'
    overRoom(mouse({ currentTarget: group(outline), target: placed() }), 2, false)
    expect(aid.points()).toHaveLength(12)
  })

  it('leaves a selected room alone, and a shape that has its own highlight', () => {
    const rect = placed({ w: 100, h: 60 })
    rect.className = 'Rect'
    overRoom(mouse({ currentTarget: group(rect), target: placed() }), 1, true)
    expect(aid.visible()).toBe(false)
    overRoom(mouse({ currentTarget: group(rect), target: placed({ planKind: 'furniture' }) }), 1, false)
    expect(aid.visible()).toBe(false)
  })

  it('does nothing for a finger, a pen, or on a screen that cannot hover', () => {
    const rect = placed({ w: 100, h: 60 })
    rect.className = 'Rect'
    const e = (pointerType) => ({ evt: { pointerType }, currentTarget: group(rect), target: placed() })
    overRoom(e('touch'), 1, false)
    overRoom(e('pen'), 1, false)
    expect(aid.visible()).toBe(false)
    hoverCapable(false)
    overRoom(e('mouse'), 1, false)
    expect(aid.visible()).toBe(false)
  })
})

describe('over furniture', () => {
  it('lights up the piece, turned with it', () => {
    overFurniture(mouse({ target: placed({ w: 30, h: 20 }, 5, 5) }), 'f1', false)
    expect(aid.points().slice(0, 2)).toEqual([5, 5])
    expect(aid.visible()).toBe(true)
  })

  it('leaves the selected piece alone, and a touch', () => {
    overFurniture(mouse({ target: placed({ w: 30, h: 20 }) }), 'f1', true)
    overFurniture({ evt: { pointerType: 'touch' }, target: placed({ w: 30, h: 20 }) }, 'f1', false)
    expect(aid.visible()).toBe(false)
  })
})

describe('over a wall', () => {
  const wall = { key: 'top', from: { x: 0, y: 0 }, to: { x: 200, y: 0 }, openings: [{ id: 'd1', start: 50, end: 80 }] }
  const at = (x, y = 0) => mouse({ target: placed({ pointer: { x, y } }) })

  it('lights up the whole wall where there is no door or window', () => {
    overWall(at(150), wall)
    expect(aid.visible()).toBe(true)
    const xs = aid.points().filter((_, i) => i % 2 === 0)
    expect(Math.min(...xs)).toBeLessThanOrEqual(0)
    expect(Math.max(...xs)).toBeGreaterThanOrEqual(200)
  })

  it('lights up just the door or window the mouse is over', () => {
    overWall(at(65), wall)
    const xs = aid.points().filter((_, i) => i % 2 === 0)
    expect(Math.min(...xs)).toBe(50)
    expect(Math.max(...xs)).toBe(80)
  })

  it('leaves the selected wall unlit, but still lights its doors and windows', () => {
    overWall(at(150), wall, { selected: true })
    expect(aid.visible()).toBe(false)
    overWall(at(65), wall, { selected: true })
    expect(aid.visible()).toBe(true)
    overWall(at(150), wall, { selected: true })
    expect(aid.visible()).toBe(false)
  })

  it('does nothing when the pointer position is not known, or for a touch', () => {
    overWall(mouse({ target: placed({ pointer: null }) }), wall)
    overWall({ evt: { pointerType: 'touch' }, target: placed({ pointer: { x: 5, y: 0 } }) }, wall)
    expect(aid.visible()).toBe(false)
  })
})

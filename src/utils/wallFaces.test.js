import { describe, expect, it } from 'vitest'
import { backColour, frontColour, interiorFaceColour, interiorFaces, paintBoundary, paintInterior, sideNames, wallColour } from './wallFaces'

const room = { wallColor: '#eeeeee' }
const wall = (x1, y1, x2, y2, extra = {}) => ({ x1, y1, x2, y2, ...extra })

describe("a room's own wall: one colour on both faces", () => {
  it('has the room colour until the wall is painted', () => {
    expect(wallColour(room, 'top')).toBe('#eeeeee')
    expect(wallColour({ ...room, exteriorColor: '#00ff00' }, 'top')).toBe('#eeeeee') // (an outside colour kept by an older plan counts for nothing)
  })

  it('paints the wall, and the other walls are not touched', () => {
    const patch = paintBoundary({ ...room, wallColors: { left: '#111111' } }, 'top', '#ff0000')
    const painted = { ...room, ...patch }
    expect(wallColour(painted, 'top')).toBe('#ff0000')
    expect(wallColour({ ...painted, wallColors: { ...patch.wallColors, left: '#111111' } }, 'left')).toBe('#111111')
    expect(wallColour(painted, 'bottom')).toBe('#eeeeee')
    expect(patch).not.toHaveProperty('outsideColors')
  })

  it('does not change the room it was given', () => {
    const before = { ...room, wallColors: { top: '#111111' } }
    const copy = JSON.stringify(before)
    paintBoundary(before, 'top', '#222222')
    expect(JSON.stringify(before)).toBe(copy)
  })
})

describe('a wall inside a room: front and back', () => {
  it('has the room colour until a face is painted, and one colour from before stands for both faces', () => {
    expect([frontColour(room, wall(0, 0, 2, 0)), backColour(room, wall(0, 0, 2, 0))]).toEqual(['#eeeeee', '#eeeeee'])
    const old = wall(0, 0, 2, 0, { color: '#ff0000' })
    expect([interiorFaceColour(room, old, 'front'), interiorFaceColour(room, old, 'back')]).toEqual(['#ff0000', '#ff0000'])
  })

  it('paints the front of a plain wall alone: the back stays the room colour', () => {
    const plain = wall(0, 0, 2, 0)
    const painted = { ...plain, ...paintInterior('front', '#ff0000') }
    expect([frontColour(room, painted), backColour(room, painted)]).toEqual(['#ff0000', '#eeeeee'])
  })

  it('paints the back alone, then the front alone, each leaving the other as it was', () => {
    const back = { ...wall(0, 0, 2, 0), ...paintInterior('back', '#0000ff') }
    expect([frontColour(room, back), backColour(room, back)]).toEqual(['#eeeeee', '#0000ff'])
    const front = { ...back, ...paintInterior('front', '#ff0000') }
    expect([frontColour(room, front), backColour(room, front)]).toEqual(['#ff0000', '#0000ff'])
  })

  it('keeps the back as it was when the front of an older, one-colour wall is painted', () => {
    const old = wall(0, 0, 2, 0, { color: '#ff0000' })
    const painted = { ...old, ...paintInterior('front', '#00ff00') }
    expect([frontColour(room, painted), backColour(room, painted)]).toEqual(['#00ff00', '#ff0000'])
  })

  it('paints both faces on request', () => {
    const painted = { ...wall(0, 0, 2, 0, { color: '#111111', backColor: '#222222' }), ...paintInterior('both', '#abcdef') }
    expect([frontColour(room, painted), backColour(room, painted)]).toEqual(['#abcdef', '#abcdef'])
  })

  it('names the two sides as they look on the plan, whichever way the wall was drawn', () => {
    expect(sideNames(wall(0, 0, 3, 0))).toEqual(['Bottom', 'Top'])
    expect(sideNames(wall(3, 0, 0, 0))).toEqual(['Top', 'Bottom'])
    expect(sideNames(wall(0, 3, 0, 0))).toEqual(['Right', 'Left'])
    expect(sideNames(wall(0, 0, 0, 3))).toEqual(['Left', 'Right'])
    expect(interiorFaces(wall(0, 0, 3, 0)).map((f) => [f.key, f.label])).toEqual([['front', 'Bottom'], ['back', 'Top'], ['both', 'Both']])
  })
})

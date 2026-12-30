import { describe, expect, it } from 'vitest'
import { backColour, faceColour, frontColour, insideColour, interiorFaceColour, interiorFaces, outsideColour, paintBoundary, paintInterior, sideNames } from './wallFaces'

const room = { wallColor: '#eeeeee' }
const wall = (x1, y1, x2, y2, extra = {}) => ({ x1, y1, x2, y2, ...extra })

describe("a room's own wall: inside and outside", () => {
  it('has the room colours until a face is painted', () => {
    expect([insideColour(room, 'top'), outsideColour(room, 'top')]).toEqual(['#eeeeee', '#eeeeee'])
    expect(outsideColour({ ...room, exteriorColor: '#00ff00' }, 'top')).toBe('#00ff00')
  })

  it('paints the inside alone: the outside stays what it was', () => {
    const patch = paintBoundary(room, 'top', 'inside', '#ff0000')
    const painted = { ...room, ...patch }
    expect(insideColour(painted, 'top')).toBe('#ff0000')
    expect(outsideColour(painted, 'top')).toBe('#eeeeee')
    expect(patch).not.toHaveProperty('outsideColors')
  })

  it('paints the outside alone, and the inside of the other walls is not touched', () => {
    const painted = { ...room, ...paintBoundary({ ...room, wallColors: { left: '#111111' } }, 'top', 'outside', '#0000ff') }
    expect(outsideColour(painted, 'top')).toBe('#0000ff')
    expect(insideColour(painted, 'top')).toBe('#eeeeee')
    expect(outsideColour(painted, 'left')).toBe('#eeeeee')
  })

  it('paints both faces on request, and a face painted before is kept when the other is painted', () => {
    const both = { ...room, ...paintBoundary(room, 'top', 'both', '#123456') }
    expect([insideColour(both, 'top'), outsideColour(both, 'top')]).toEqual(['#123456', '#123456'])
    const first = { ...room, ...paintBoundary(room, 'top', 'inside', '#ff0000') }
    const then = { ...first, ...paintBoundary(first, 'top', 'outside', '#0000ff') }
    expect([faceColour(then, 'top', 'inside'), faceColour(then, 'top', 'outside')]).toEqual(['#ff0000', '#0000ff'])
  })

  it('does not change the room it was given', () => {
    const before = { ...room, wallColors: { top: '#111111' } }
    const copy = JSON.stringify(before)
    paintBoundary(before, 'top', 'both', '#222222')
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

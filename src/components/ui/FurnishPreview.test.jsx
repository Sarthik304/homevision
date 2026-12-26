// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import FurnishPreview from './FurnishPreview'
import { getColors } from '../../theme'

const color = getColors(false)
const WALLS = { top: true, bottom: true, left: true, right: true }
const room = (extra = {}) => ({ id: 'r', name: 'Bedroom', x: 0, y: 0, width: 4, height: 3, walls: WALLS, doors: [], windows: [], furniture: [], ...extra })
const piece = (type, x, y, extra = {}) => ({ id: `${type}-${x}`, type, label: type, x, y, width: 1, depth: 1, height: 0.5, color: '#8ecae6', rotation: 0, ...extra })
const view = (r, pieces) => render(<FurnishPreview room={r} pieces={pieces} color={color} label="Plan of Bedroom" />)

afterEach(cleanup)

describe('FurnishPreview', () => {
  it('is one picture with a name a screen reader can read, in the room\'s own metres', () => {
    const { container } = view(room(), [piece('bed', 1, 1)])
    expect(screen.getByRole('img', { name: 'Plan of Bedroom' })).toBeInTheDocument()
    const box = container.querySelector('svg').getAttribute('viewBox').split(' ').map(Number)
    expect(box[2]).toBeGreaterThan(4)
    expect(box[3]).toBeGreaterThan(3)
  })

  it('draws new pieces in their colours and what was there already as an outline only', () => {
    const r = room({ furniture: [piece('chair', 0.2, 0.2, { id: 'old', color: '#abcdef' })] })
    const { container } = view(r, [piece('bed', 2, 1)])
    const filled = [...container.querySelectorAll('rect')].filter((el) => el.getAttribute('fill') === '#8ecae6')
    const outlined = [...container.querySelectorAll('rect')].filter((el) => el.getAttribute('fill') === 'none')
    expect(filled).toHaveLength(1)
    expect(outlined.length).toBeGreaterThanOrEqual(1)
    expect(container.innerHTML).not.toContain('#abcdef')
  })

  it('draws a turned piece turned about its own centre, and a ceiling piece dashed', () => {
    const { container } = view(room(), [piece('bed', 1, 1, { rotation: 90 }), piece('ceiling-fan', 2, 1, { height: 0.3 })])
    const rects = [...container.querySelectorAll('rect')]
    expect(rects.find((el) => el.getAttribute('transform') === 'rotate(90 1.5 1.5)')).toBeTruthy()
    expect(rects.filter((el) => el.getAttribute('stroke-dasharray'))).toHaveLength(1)
  })

  it('draws an L-shaped room as an L, and doors and windows on its walls', () => {
    const l = room({ shape: 'L', notchWidth: 1.5, notchHeight: 1.2, doors: [{ id: 'd', wall: 'bottom', offset: 0.5, width: 0.9 }], windows: [{ id: 'w', wall: 'left', offset: 0.5, width: 1.2 }] })
    const { container } = view(l, [])
    expect(container.querySelector('polygon, path')).toBeTruthy()
    expect(container.querySelectorAll('line').length).toBeGreaterThanOrEqual(2)
  })
})

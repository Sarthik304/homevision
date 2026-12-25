// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import PlanThumb from './PlanThumb'
import { getColors } from '../../theme'

const color = getColors(false)
const room = (id, fields = {}) => ({ id, x: 0, y: 0, width: 4, height: 3, floorColor: '#aabbcc', ...fields })

const polygons = (container) => [...container.querySelectorAll('polygon')]
const pointsOf = (polygon) => polygon.getAttribute('points').split(' ').map((pair) => pair.split(',').map(Number))
const viewBoxOf = (container) => container.querySelector('svg').getAttribute('viewBox').split(' ').map(Number)

describe('PlanThumb', () => {
  it('draws one outline per room, in the room\'s floor colour', () => {
    const { container } = render(<PlanThumb rooms={[room(1), room(2, { x: 4, floorColor: '#112233' })]} color={color} />)
    const drawn = polygons(container)
    expect(drawn).toHaveLength(2)
    expect(drawn[0]).toHaveAttribute('fill', '#aabbcc')
    expect(drawn[1]).toHaveAttribute('fill', '#112233')
    expect(drawn[0]).toHaveAttribute('stroke', color.text)
    expect(pointsOf(drawn[0])).toEqual([[0, 0], [4, 0], [4, 3], [0, 3]])
  })

  it('draws an L-shaped room as six corners, with the notch cut out of its top right', () => {
    const { container } = render(<PlanThumb rooms={[room(1, { shape: 'L', width: 6, height: 5, notchWidth: 2, notchHeight: 2 })]} color={color} />)
    expect(pointsOf(polygons(container)[0])).toEqual([[0, 0], [4, 0], [4, 2], [6, 2], [6, 5], [0, 5]])
  })

  it('draws a four-sided room by its own corners', () => {
    const corners = { tl: { x: 0, y: 0 }, tr: { x: 5, y: 1 }, br: { x: 4, y: 4 }, bl: { x: 1, y: 3 } }
    const { container } = render(<PlanThumb rooms={[room(1, { shape: 'quad', width: 5, height: 4, corners })]} color={color} />)
    expect(pointsOf(polygons(container)[0])).toEqual([[0, 0], [5, 1], [4, 4], [1, 3]])
  })

  it('draws a turned room turned about its middle', () => {
    const { container } = render(<PlanThumb rooms={[room(1, { width: 4, height: 2, rotation: 90 })]} color={color} />)
    const points = pointsOf(polygons(container)[0])
    const xs = points.map(([x]) => x)
    const ys = points.map(([, y]) => y)
    // 4 wide x 2 deep turned a quarter is 2 wide x 4 deep, about the same middle (2, 1)
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(2)
    expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(4)
    expect((Math.max(...xs) + Math.min(...xs)) / 2).toBeCloseTo(2)
    expect((Math.max(...ys) + Math.min(...ys)) / 2).toBeCloseTo(1)
  })

  it('fits the picture to the rooms wherever they sit, with a small margin', () => {
    const { container } = render(<PlanThumb rooms={[room(1, { x: 100, y: -50, width: 10, height: 10 })]} color={color} />)
    const [left, top, width, height] = viewBoxOf(container)
    expect(left).toBeLessThan(100)
    expect(left + width).toBeGreaterThan(110)
    expect(top).toBeLessThan(-50)
    expect(top + height).toBeGreaterThan(-40)
    expect(width).toBeLessThan(11) // (a margin, not a far-off origin)
  })

  it('fits rooms spread over several places', () => {
    const { container } = render(<PlanThumb rooms={[room(1), room(2, { x: 10, y: 8 })]} color={color} />)
    const [left, top, width, height] = viewBoxOf(container)
    expect(left).toBeLessThanOrEqual(0)
    expect(top).toBeLessThanOrEqual(0)
    expect(left + width).toBeGreaterThanOrEqual(14)
    expect(top + height).toBeGreaterThanOrEqual(11)
  })

  it('does not fail with no rooms: an empty picture', () => {
    const { container } = render(<PlanThumb rooms={[]} color={color} />)
    expect(polygons(container)).toHaveLength(0)
    expect(viewBoxOf(container).every(Number.isFinite)).toBe(true)
  })

  it('says what it is: a plan of the home, or what it is told', () => {
    const { rerender } = render(<PlanThumb rooms={[room(1)]} color={color} />)
    expect(screen.getByRole('img', { name: 'Plan of the home' })).toBeInTheDocument()
    rerender(<PlanThumb rooms={[room(1)]} color={color} label="Plan of Beach house" />)
    expect(screen.getByRole('img', { name: 'Plan of Beach house' })).toBeInTheDocument()
  })

  it('is the size asked for: a number of pixels, or all the room it is given', () => {
    const { container, rerender } = render(<PlanThumb rooms={[room(1)]} color={color} />)
    expect(container.querySelector('svg')).toHaveAttribute('width', '84')
    rerender(<PlanThumb rooms={[room(1)]} color={color} size={120} />)
    expect(container.querySelector('svg')).toHaveAttribute('height', '120')
    rerender(<PlanThumb rooms={[room(1)]} color={color} size="100%" />)
    expect(container.querySelector('svg')).toHaveAttribute('width', '100%')
  })

  it('uses the theme\'s surface colour for a room with no floor colour', () => {
    const { container } = render(<PlanThumb rooms={[room(1, { floorColor: undefined })]} color={color} />)
    expect(polygons(container)[0]).toHaveAttribute('fill', color.surface)
  })

  it('draws two rooms that share an id without losing one', () => {
    const { container } = render(<PlanThumb rooms={[room(1), room(1, { x: 4 })]} color={color} />)
    expect(polygons(container)).toHaveLength(2)
  })
})

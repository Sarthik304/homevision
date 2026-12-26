// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import SuggestionsCard from './SuggestionsCard'
import { getColors } from '../../theme'

const color = getColors(false)
const WALLS = { top: true, bottom: true, left: true, right: true }
const room = (extra = {}) => ({ id: 'r', name: 'Bedroom', x: 0, y: 0, width: 3.6, height: 3.6, walls: WALLS, doors: [], windows: [], furniture: [], ...extra })
const piece = (type, x, y, width, depth, extra = {}) => ({ id: `${type}-${x}`, type, label: type, x, y, width, depth, height: 0.5, color: '#999', rotation: 0, ...extra })

afterEach(cleanup)

describe('SuggestionsCard', () => {
  it('lists ideas for a bare bedroom as ideas, not rules, and changes nothing', () => {
    const r = room()
    render(<SuggestionsCard room={r} unit="m" color={color} />)
    const group = screen.getByRole('group', { name: 'Suggestions for this room' })
    expect(within(group).getByText(/Ideas to think about, not rules/)).toBeInTheDocument()
    expect(within(group).getAllByRole('listitem').length).toBeGreaterThan(0)
    expect(r.furniture).toEqual([])
    expect(within(group).queryByRole('button')).toBeNull() // (nothing to press: nothing is applied for the person)
  })

  it('says there is nothing to suggest when there is nothing', () => {
    render(<SuggestionsCard room={room({ name: 'Passage' })} unit="m" color={color} />)
    expect(screen.getByText('Nothing to suggest for this room right now.')).toBeInTheDocument()
    expect(screen.queryByRole('list')).toBeNull()
  })

  it('names a bed with no room beside it, in the unit the plan uses, and keeps to suggesting', () => {
    const r = room({ furniture: [piece('bed', 0.2, 0.2, 1.8, 2), piece('wardrobe', 2.0, 0.2, 1.2, 0.6)] })
    const { rerender } = render(<SuggestionsCard room={r} unit="m" color={color} />)
    const metric = screen.getAllByRole('listitem').map((li) => li.textContent).join('\n')
    expect(metric).toMatch(/less than 60 cm beside the bed on either side/)
    rerender(<SuggestionsCard room={r} unit="ft" color={color} />)
    const feet = screen.getAllByRole('listitem').map((li) => li.textContent).join('\n')
    expect(feet).toMatch(/less than 2 ft beside the bed/)
    for (const text of [metric, feet]) expect(text).not.toMatch(/must|wrong|illegal|violat|not allowed|error/i)
  })
})

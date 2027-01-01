// @vitest-environment jsdom
// The side panel keeps to labels and short status lines: the explaining lives in the Help (src/constants/helpMoved/panel.js).
// This opens every section of the panel and fails if a piece of text grows past a short sentence, so a long explainer cannot creep back in.
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import Sidebar from './Sidebar'
import useHouseStore from '../../store/useHouseStore'
import { twoRoomState } from '../../test/fixtureRooms'

const LIMIT = 100

// Messages about this plan that the utils work out (utils/layoutSuggestions.js, utils/daylight.js), not text written in the panel:
// what was found, and what would help. They are still one or two sentences; shortening them is a change to those utils.
const ALLOWED = [/ has no furniture yet\. /, /^No window on an outside wall\. /]

const initialState = useHouseStore.getState()
beforeEach(() => {
  useHouseStore.setState({ ...initialState, ...twoRoomState(), north: 0 }, true)
})
afterEach(cleanup)

// open every section that starts closed, so what is behind each one is looked at too (a few passes: a section can hold another)
function openEverything() {
  for (let pass = 0; pass < 3; pass++) {
    for (const button of screen.queryAllByRole('button')) {
      if (button.getAttribute('aria-expanded') === 'false') act(() => { fireEvent.click(button) })
    }
  }
}

// every element's own text (what it says itself, not what its children say), longer than the limit
function longTexts(root) {
  const found = []
  for (const el of root.querySelectorAll('*')) {
    if (['SCRIPT', 'STYLE', 'OPTION', 'TEXTAREA'].includes(el.tagName)) continue
    const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').replace(/\s+/g, ' ').trim()
    if (own.length > LIMIT && !ALLOWED.some((pattern) => pattern.test(own))) found.push(own)
  }
  return found
}

describe('the side panel keeps to short lines', () => {
  it('with nothing picked', () => {
    const { container } = render(<Sidebar />)
    openEverything()
    expect(longTexts(container)).toEqual([])
  })

  it('with a room picked and every section open', () => {
    useHouseStore.getState().selectRoom(1)
    const { container } = render(<Sidebar />)
    openEverything()
    expect(screen.getByText('Edit: Living Room')).toBeInTheDocument()
    expect(longTexts(container)).toEqual([])
  })

  it('with the Vastu checks on, and the Light and air hints open', () => {
    const { container } = render(<Sidebar />)
    fireEvent.click(screen.getByRole('button', { name: 'Show Vastu checks' }))
    fireEvent.click(screen.getByRole('button', { name: 'Light and air hints' }))
    expect(longTexts(document.body)).toEqual([])
    expect(container.textContent).toMatch(/Often suggested/)
  })

  it('with the Area card open', () => {
    const { container } = render(<Sidebar />)
    fireEvent.click(screen.getByRole('button', { name: /Carpet area by room/ }))
    expect(longTexts(container)).toEqual([])
  })
})

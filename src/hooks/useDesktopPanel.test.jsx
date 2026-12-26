// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import useDesktopPanel, { PANEL_WIDTH } from './useDesktopPanel'

// a matchMedia stand-in that answers yes only to the queries a test lists
let matching
const originalMatchMedia = window.matchMedia
beforeEach(() => {
  matching = new Set()
  window.matchMedia = (query) => ({ matches: matching.has(query), media: query, addEventListener: () => {}, removeEventListener: () => {} })
})
afterEach(() => {
  window.matchMedia = originalMatchMedia
})

const PHONE = '(max-width: 760px), (pointer: coarse) and (max-height: 500px)'
const TOUCH = '(pointer: coarse)'
const FROM_1200 = '(min-width: 1200px)'
const FROM_1600 = '(min-width: 1600px)'

function Probe() {
  const { wide, twoColumns, width } = useDesktopPanel()
  return <div>{`wide:${wide} two:${twoColumns} width:${width}`}</div>
}
const shows = (text) => expect(screen.getByText(text)).toBeInTheDocument()

describe('how much room the side panel gets', () => {
  it('keeps 280px on a small window', () => {
    render(<Probe />)
    shows(`wide:false two:false width:${PANEL_WIDTH.narrow}`)
  })

  it('is wider from 1200px of window, and in two columns from 1600px', () => {
    matching.add(FROM_1200)
    const first = render(<Probe />)
    shows(`wide:true two:false width:${PANEL_WIDTH.wide}`)
    first.unmount()

    matching.add(FROM_1600)
    render(<Probe />)
    shows(`wide:true two:true width:${PANEL_WIDTH.twoColumns}`)
  })

  it('stays narrow on a touch screen, however wide, and on a phone', () => {
    matching.add(FROM_1200)
    matching.add(FROM_1600)
    matching.add(TOUCH)
    const tablet = render(<Probe />)
    shows(`wide:false two:false width:${PANEL_WIDTH.narrow}`)
    tablet.unmount()

    matching.delete(TOUCH)
    matching.add(PHONE)
    render(<Probe />)
    shows(`wide:false two:false width:${PANEL_WIDTH.narrow}`)
  })
})

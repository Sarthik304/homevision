// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import useMediaQuery from './useMediaQuery'
import useIsLandscapePhone from './useIsLandscapePhone'
import useIsMobile from './useIsMobile'

// a matchMedia stand-in whose answers (and change events) the test controls
let matching
let listeners
const originalMatchMedia = window.matchMedia

beforeEach(() => {
  matching = new Set()
  listeners = new Map()
  window.matchMedia = (query) => ({
    get matches() {
      return matching.has(query)
    },
    media: query,
    addEventListener: (_event, fn) => listeners.set(fn, query),
    removeEventListener: (_event, fn) => listeners.delete(fn),
  })
})

afterEach(() => {
  window.matchMedia = originalMatchMedia
})

const setMatch = (query, value) =>
  act(() => {
    if (value) matching.add(query)
    else matching.delete(query)
    listeners.forEach((q, fn) => q === query && fn())
  })

function Probe({ query }) {
  return <div>{useMediaQuery(query) ? 'yes' : 'no'}</div>
}

describe('useMediaQuery', () => {
  it('reports whether the query matches, and follows it live', () => {
    render(<Probe query="(max-width: 100px)" />)
    expect(screen.getByText('no')).toBeInTheDocument()

    setMatch('(max-width: 100px)', true)
    expect(screen.getByText('yes')).toBeInTheDocument()

    setMatch('(max-width: 100px)', false)
    expect(screen.getByText('no')).toBeInTheDocument()
  })

  it('stops listening when unmounted', () => {
    const { unmount } = render(<Probe query="(max-width: 100px)" />)
    expect(listeners.size).toBe(1)
    unmount()
    expect(listeners.size).toBe(0)
  })
})

describe('phone hooks', () => {
  function Phone() {
    return (
      <div>
        mobile:{String(useIsMobile())} landscape:{String(useIsLandscapePhone())}
      </div>
    )
  }

  it('treats a narrow screen as mobile but not landscape', () => {
    matching.add('(max-width: 760px), (pointer: coarse) and (max-height: 500px)')
    render(<Phone />)
    expect(screen.getByText('mobile:true landscape:false')).toBeInTheDocument()
  })

  it('treats a short touch screen held sideways as both', () => {
    matching.add('(max-width: 760px), (pointer: coarse) and (max-height: 500px)')
    matching.add('(pointer: coarse) and (orientation: landscape) and (max-height: 500px)')
    render(<Phone />)
    expect(screen.getByText('mobile:true landscape:true')).toBeInTheDocument()
  })
})

import { describe, expect, it } from 'vitest'
import { BAR_FITS_FROM, QUERY } from './breakpoints'

// the queries are the ones the layout has always used: a change here changes which layout a screen gets
describe('breakpoints', () => {
  it('keeps the queries the hooks and the top bar rely on', () => {
    expect(QUERY.phone).toBe('(max-width: 760px), (pointer: coarse) and (max-height: 500px)')
    expect(QUERY.landscapePhone).toBe('(pointer: coarse) and (orientation: landscape) and (max-height: 500px)')
    expect(QUERY.touch).toBe('(pointer: coarse)')
    expect(QUERY.tinyPhone).toBe('(max-width: 350px)')
    expect(QUERY.panelWide).toBe('(min-width: 1200px)')
    expect(QUERY.panelTwoColumns).toBe('(min-width: 1600px)')
    expect(QUERY.barHint).toBe('(min-width: 1700px)')
  })

  it('folds the top bar one pixel below the width it fits from', () => {
    expect(QUERY.barFolded(BAR_FITS_FROM.signedOut)).toBe('(max-width: 1365px)')
    expect(QUERY.barFolded(BAR_FITS_FROM.signedIn)).toBe('(max-width: 1511px)')
    expect(QUERY.barFolded(BAR_FITS_FROM.signedInPublic)).toBe('(max-width: 1631px)')
  })
})

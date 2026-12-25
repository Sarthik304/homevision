import { describe, expect, it } from 'vitest'
import { DEFAULT_SORT, SORT_CHOICES, editedFullText, editedText, roomsText, searchDesigns, shareStatus, sortDesigns } from './designList'

// a Friday afternoon, in the machine's own time zone (the "yesterday" and "today" sums go by the calendar day there)
const NOW = new Date(2026, 11, 25, 15, 0, 0).getTime()
const ago = (ms) => new Date(NOW - ms).toISOString()
const MIN = 60 * 1000
const HOUR = 60 * MIN
const DAY = 24 * HOUR

const design = (id, name, updated_at, extra = {}) => ({ id, name, updated_at, is_public: false, ...extra })
const ids = (list) => list.map((d) => d.id)

describe('searchDesigns', () => {
  const designs = [design('a', 'Beach House'), design('b', 'Flat in town'), design('c', 'house on the hill')]

  it('keeps everything for an empty or blank search', () => {
    expect(searchDesigns(designs, '')).toBe(designs)
    expect(searchDesigns(designs, '   ')).toBe(designs)
    expect(searchDesigns(designs, undefined)).toBe(designs)
  })

  it('matches part of a name, whatever the capital letters', () => {
    expect(ids(searchDesigns(designs, 'HOUSE'))).toEqual(['a', 'c'])
    expect(ids(searchDesigns(designs, 'flat'))).toEqual(['b'])
  })

  it('wants every word typed to be in the name, in any order', () => {
    expect(ids(searchDesigns(designs, 'house beach'))).toEqual(['a'])
    expect(ids(searchDesigns(designs, 'hill  house'))).toEqual(['c'])
    expect(searchDesigns(designs, 'house flat')).toEqual([])
  })

  it('finds nothing for a word that is in no name, and copes with a design with no name', () => {
    expect(searchDesigns(designs, 'castle')).toEqual([])
    expect(searchDesigns([{ id: 'x' }], 'a')).toEqual([])
  })
})

describe('sortDesigns', () => {
  const designs = [
    design('mid', 'banana', ago(2 * DAY)),
    design('new', 'Cherry', ago(1 * HOUR)),
    design('old', 'apple', ago(30 * DAY)),
  ]

  it('has the choices the screen offers, starting with the newest', () => {
    expect(DEFAULT_SORT).toBe('newest')
    expect(SORT_CHOICES.map((c) => c.key)).toEqual(['newest', 'oldest', 'name', 'name-desc', 'shared'])
  })

  it('puts the most recently edited first, or last', () => {
    expect(ids(sortDesigns(designs, 'newest', NOW))).toEqual(['new', 'mid', 'old'])
    expect(ids(sortDesigns(designs, 'oldest', NOW))).toEqual(['old', 'mid', 'new'])
  })

  it('sorts by name whatever the capital letters, and in reverse', () => {
    expect(ids(sortDesigns(designs, 'name', NOW))).toEqual(['old', 'mid', 'new'])
    expect(ids(sortDesigns(designs, 'name-desc', NOW))).toEqual(['new', 'mid', 'old'])
  })

  it('counts numbers as numbers: Plan 2 comes before Plan 10', () => {
    const plans = [design('ten', 'Plan 10', ago(DAY)), design('two', 'Plan 2', ago(2 * DAY))]
    expect(ids(sortDesigns(plans, 'name', NOW))).toEqual(['two', 'ten'])
  })

  it('breaks a tie by the most recently edited', () => {
    const same = [design('older', 'Plan A', ago(5 * DAY)), design('newer', 'plan a', ago(1 * DAY)), design('b', 'Plan B', ago(3 * DAY))]
    expect(ids(sortDesigns(same, 'name', NOW))).toEqual(['newer', 'older', 'b'])
    expect(ids(sortDesigns(same, 'name-desc', NOW))).toEqual(['b', 'newer', 'older'])
  })

  it('puts live links first, then expired ones, then designs not shared, the newest first within each', () => {
    const shared = [
      design('off-new', 'a', ago(1 * HOUR)),
      design('expired', 'b', ago(2 * DAY), { is_public: true, share_expires_at: ago(DAY) }),
      design('live-old', 'c', ago(9 * DAY), { is_public: true, share_expires_at: null }),
      design('live-new', 'd', ago(3 * DAY), { is_public: true, share_expires_at: new Date(NOW + DAY).toISOString() }),
      design('off-old', 'e', ago(20 * DAY)),
    ]
    expect(ids(sortDesigns(shared, 'shared', NOW))).toEqual(['live-new', 'live-old', 'expired', 'off-new', 'off-old'])
  })

  it('does not change the list it was given', () => {
    const before = ids(designs)
    const sorted = sortDesigns(designs, 'name', NOW)
    expect(ids(designs)).toEqual(before)
    expect(sorted).not.toBe(designs)
  })

  it('falls back to newest first for a sort it does not know, and puts a design with no date last', () => {
    expect(ids(sortDesigns(designs, 'nonsense', NOW))).toEqual(['new', 'mid', 'old'])
    const undated = [design('none', 'z', undefined), design('new', 'a', ago(HOUR))]
    expect(ids(sortDesigns(undated, 'newest', NOW))).toEqual(['new', 'none'])
  })
})

describe('editedText', () => {
  it('says "just now" for under a minute, and for a clock a little behind', () => {
    expect(editedText(ago(10 * 1000), NOW)).toBe('Edited just now')
    expect(editedText(new Date(NOW + 5000).toISOString(), NOW)).toBe('Edited just now')
  })

  it('counts minutes in the first hour', () => {
    expect(editedText(ago(MIN), NOW)).toBe('Edited 1 min ago')
    expect(editedText(ago(45 * MIN), NOW)).toBe('Edited 45 min ago')
  })

  it('counts hours later the same day', () => {
    expect(editedText(ago(HOUR), NOW)).toBe('Edited 1 hour ago')
    expect(editedText(ago(3 * HOUR), NOW)).toBe('Edited 3 hours ago')
  })

  it('says yesterday for the day before, even when it was less than 24 hours ago', () => {
    expect(editedText(new Date(2026, 11, 24, 23, 30).toISOString(), NOW)).toBe('Edited yesterday')
    expect(editedText(ago(DAY + HOUR), NOW)).toBe('Edited yesterday')
  })

  it('counts days for up to a week', () => {
    expect(editedText(ago(2 * DAY), NOW)).toBe('Edited 2 days ago')
    expect(editedText(ago(6 * DAY), NOW)).toBe('Edited 6 days ago')
  })

  it('gives the date after that', () => {
    const text = editedText(ago(20 * DAY), NOW, 'en-GB')
    expect(text).toBe('Edited 5 Dec 2026')
  })

  it('says nothing for a date that is not one', () => {
    expect(editedText('not a date', NOW)).toBe('')
    expect(editedText(undefined, NOW)).toBe('')
    expect(editedFullText('not a date')).toBe('')
  })

  it('gives the exact time for a tooltip', () => {
    expect(editedFullText(ago(0), 'en-GB')).toMatch(/25 Dec 2026/)
  })
})

describe('shareStatus', () => {
  it('says a design is not shared when its link is off', () => {
    expect(shareStatus(design('a', 'A', ago(DAY)), NOW)).toEqual({ state: 'off', text: 'Not shared' })
  })

  it('says a link with no end is shared by link', () => {
    expect(shareStatus(design('a', 'A', ago(DAY), { is_public: true, share_expires_at: null }), NOW)).toEqual({ state: 'live', text: 'Shared by link' })
  })

  it('says until when a link has an end date', () => {
    const status = shareStatus(design('a', 'A', ago(DAY), { is_public: true, share_expires_at: new Date(2027, 0, 3, 12).toISOString() }), NOW, 'en-GB')
    expect(status.state).toBe('live')
    expect(status.text).toBe('Shared by link, until 3 Jan')
  })

  it('says a link that has run out has expired', () => {
    expect(shareStatus(design('a', 'A', ago(DAY), { is_public: true, share_expires_at: ago(HOUR) }), NOW)).toEqual({ state: 'expired', text: 'Link expired' })
  })

  it('treats a database without the link controls as a link with no end', () => {
    expect(shareStatus({ id: 'a', name: 'A', updated_at: ago(DAY), is_public: true }, NOW).state).toBe('live')
  })
})

describe('roomsText', () => {
  it('counts rooms, and floors when there are several', () => {
    expect(roomsText({ roomCount: 1, floors: 1 })).toBe('1 room')
    expect(roomsText({ roomCount: 6, floors: 1 })).toBe('6 rooms')
    expect(roomsText({ roomCount: 8, floors: 2 })).toBe('8 rooms · 2 floors')
  })

  it('says so for a plan with no rooms', () => {
    expect(roomsText({ roomCount: 0, floors: 1 })).toBe('No rooms yet')
  })
})

import { describe, expect, it } from 'vitest'
import { EXPIRY_CHOICES, expiryFor, expiryTag, expiryText, linkState, opensText, supportsLinkControls } from './shareExpiry'

const NOW = Date.parse('2027-01-01T12:00:00Z')
const shared = (extra = {}) => ({ id: 'a', name: 'Flat', is_public: true, share_expires_at: null, share_open_count: 0, share_last_opened_at: null, ...extra })

describe('expiryFor', () => {
  it('is a number of days from now for each choice, and nothing for "never"', () => {
    expect(expiryFor('never', NOW)).toBeNull()
    expect(expiryFor('1', NOW)).toBe('2027-01-02T12:00:00.000Z')
    expect(expiryFor('7', NOW)).toBe('2027-01-08T12:00:00.000Z')
    expect(expiryFor('30', NOW)).toBe('2027-01-31T12:00:00.000Z')
  })

  it('is nothing for a choice nobody offered, rather than a link that dies at once', () => {
    expect(expiryFor('yesterday', NOW)).toBeNull()
    expect(expiryFor(undefined, NOW)).toBeNull()
  })

  it('starts with the choice that does not expire, so sharing behaves as it always has', () => {
    expect(EXPIRY_CHOICES[0]).toMatchObject({ key: 'never', days: null })
  })
})

describe('linkState', () => {
  it('is off for a design that is not shared, whatever date it carries', () => {
    expect(linkState(shared({ is_public: false, share_expires_at: '2020-01-01T00:00:00Z' }), NOW)).toBe('off')
  })

  it('is live with no end, or an end still ahead, and expired from the moment it passes', () => {
    expect(linkState(shared(), NOW)).toBe('live')
    expect(linkState(shared({ share_expires_at: '2027-01-01T12:00:01Z' }), NOW)).toBe('live')
    expect(linkState(shared({ share_expires_at: '2027-01-01T12:00:00Z' }), NOW)).toBe('expired')
    expect(linkState(shared({ share_expires_at: '2026-12-31T00:00:00Z' }), NOW)).toBe('expired')
  })
})

describe('supportsLinkControls', () => {
  it('is true only when the database sent the fields, so an old database is not offered what it cannot do', () => {
    expect(supportsLinkControls(shared())).toBe(true)
    expect(supportsLinkControls({ id: 'a', name: 'Flat', is_public: true })).toBe(false)
  })
})

describe('what the owner is told', () => {
  it('says when a link works until, or that it works until sharing is turned off', () => {
    expect(expiryText(shared(), NOW, 'en-GB')).toBe('This link works until you turn sharing off')
    expect(expiryText(shared({ share_expires_at: '2027-01-08T12:00:00Z' }), NOW, 'en-GB')).toMatch(/^This link works until 8 Jan 2027/)
  })

  it('says when a link stopped working', () => {
    expect(expiryText(shared({ share_expires_at: '2026-12-25T12:00:00Z' }), NOW, 'en-GB')).toMatch(/^This link stopped working on 25 Dec 2026/)
  })

  it('counts the opens in words, with the last time', () => {
    expect(opensText(shared(), 'en-GB')).toBe('Not opened yet')
    expect(opensText(shared({ share_open_count: 1, share_last_opened_at: '2026-12-30T09:00:00Z' }), 'en-GB')).toMatch(/^Opened once, last on 30 Dec 2026/)
    expect(opensText(shared({ share_open_count: 12, share_last_opened_at: '2026-12-30T09:00:00Z' }), 'en-GB')).toMatch(/^Opened 12 times, last on 30 Dec 2026/)
    expect(opensText({ id: 'a' }, 'en-GB')).toBe('Not opened yet') // (a database without the count)
  })

  it('gives a short tag for the list of designs', () => {
    expect(expiryTag(shared(), NOW, 'en-GB')).toBe('')
    expect(expiryTag(shared({ share_expires_at: '2027-01-08T12:00:00Z' }), NOW, 'en-GB')).toBe('until 8 Jan')
    expect(expiryTag(shared({ share_expires_at: '2026-12-25T12:00:00Z' }), NOW, 'en-GB')).toBe('link expired')
  })
})

// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { designsFileData, designsFileName, designsFileText, downloadDesignsFile, UNREADABLE_DESIGN } from './designsFile'
import { readPlanFile } from './planFile'
import { toStoredPlan } from './storedPlan'
import { INITIAL_ROOMS } from '../constants/initialLayout'
import { buildTemplate } from '../constants/templates'

const NOW = new Date(2026, 11, 26, 10, 0, 0) // 26 December 2026, as the machine's clock has it
const row = (name, rooms, updated_at = '2026-12-01T09:30:00Z') => ({ id: name, name, rooms, updated_at })

describe('designsFileData', () => {
  const sample = row('Sample home', INITIAL_ROOMS)
  const twoBhk = buildTemplate('2bhk') // (made once: each call gives its doors and windows new ids)
  const withNorthAndCut = row('Plan B', toStoredPlan(twoBhk, 40, 1.2, { x: 0, y: 0, width: 9.144, height: 12.192 }), '2026-12-20T18:00:00Z')

  it('says what it is and whose it is, and counts the designs', () => {
    const data = designsFileData({ email: 'a@b.com', designs: [sample, withNorthAndCut], unit: 'ft' }, NOW)
    expect(data).toMatchObject({ format: 'homevision-designs', version: 1, account: { email: 'a@b.com' }, count: 2 })
    expect(data.exportedAt).toBe(NOW.toISOString())
    expect(data.about).toMatch(/Every design saved/)
  })

  it('puts the brief for the architect into the design it belongs to, and null for a design without one', () => {
    const brief = { adults: 2, mustHave: 'A pooja room' }
    const [first, second] = designsFileData({ email: 'a@b.com', designs: [sample, row('Plan C', toStoredPlan(twoBhk, null, null, null, brief))], unit: 'ft' }, NOW).designs
    expect(first.brief).toBeNull()
    expect(second.brief).toEqual(brief)
    expect(readPlanFile(JSON.stringify(second)).brief).toEqual(brief)
  })

  it('writes each design as a plan file: name, rooms, units, north, cut height, and when it was last edited', () => {
    const [first, second] = designsFileData({ email: 'a@b.com', designs: [sample, withNorthAndCut], unit: 'ft' }, NOW).designs
    expect(first).toMatchObject({ format: 'homevision-plan', name: 'Sample home', units: { geometry: 'metres', shownIn: 'ft' }, north: null, cutHeight: null, plot: null, lastEdited: '2026-12-01T09:30:00Z' })
    expect(first.rooms).toEqual(INITIAL_ROOMS)
    expect(second).toMatchObject({ name: 'Plan B', north: 40, cutHeight: 1.2, plot: { x: 0, y: 0, width: 9.144, height: 12.192 }, lastEdited: '2026-12-20T18:00:00Z' })
    expect(second.rooms).toEqual(twoBhk)
  })

  it('leaves every design in the order it was given', () => {
    const names = designsFileData({ email: 'a@b.com', designs: [row('C', []), row('A', []), row('B', [])], unit: 'm' }, NOW).designs.map((d) => d.name)
    expect(names).toEqual(['C', 'A', 'B'])
  })

  it('keeps one entry usable as a plan file of its own: it opens with Open a plan file', () => {
    const [entry] = designsFileData({ email: 'a@b.com', designs: [withNorthAndCut], unit: 'ft' }, NOW).designs
    const back = readPlanFile(JSON.stringify(entry))
    expect(back).toMatchObject({ name: 'Plan B', unit: 'ft', north: 40, cutHeight: 1.2, plot: { x: 0, y: 0, width: 9.144, height: 12.192 } })
    expect(back.rooms).toEqual(twoBhk)
  })

  it('never leaves a design out: one whose data cannot be read as a plan goes in as it is stored, and says so', () => {
    const damaged = row('Broken', { not: 'rooms' })
    const data = designsFileData({ email: 'a@b.com', designs: [damaged, sample], unit: 'm' }, NOW)
    expect(data.count).toBe(2)
    expect(data.designs[0]).toEqual({ name: 'Broken', lastEdited: '2026-12-01T09:30:00Z', problem: UNREADABLE_DESIGN, stored: { not: 'rooms' } })
    expect(data.designs[1].name).toBe('Sample home')
  })

  it('is an empty list, not an error, for an account with no designs', () => {
    expect(designsFileData({ email: 'a@b.com', designs: [], unit: 'm' }, NOW)).toMatchObject({ count: 0, designs: [] })
  })

  it('is spread over lines, so a person can read it', () => {
    expect(designsFileText({ email: 'a@b.com', designs: [sample], unit: 'm' }, NOW).split('\n').length).toBeGreaterThan(10)
  })
})

describe('designsFileName', () => {
  it('has the date in it, as it is where the person is', () => {
    expect(designsFileName(NOW)).toBe('homevision-designs-2026-12-26.json')
    expect(designsFileName(new Date(2027, 0, 5))).toBe('homevision-designs-2027-01-05.json')
  })
})

describe('downloadDesignsFile', () => {
  afterEach(() => vi.restoreAllMocks())

  it('hands the browser one file, named with the date, and reports what is in it', async () => {
    let saved = null
    let blob = null
    URL.createObjectURL = vi.fn((b) => ((blob = b), 'blob:fake'))
    URL.revokeObjectURL = vi.fn()
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function () {
      saved = this.download
    })

    const outcome = downloadDesignsFile({ email: 'a@b.com', designs: [row('A', INITIAL_ROOMS), row('B', 'junk')], unit: 'm' }, NOW)

    expect(saved).toBe('homevision-designs-2026-12-26.json')
    expect(outcome).toEqual({ fileName: 'homevision-designs-2026-12-26.json', count: 2, unreadable: 1 })
    expect(blob.type).toBe('application/json')
    expect(JSON.parse(await blob.text()).designs).toHaveLength(2)
  })
})

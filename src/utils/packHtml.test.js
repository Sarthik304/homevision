// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { DISCLAIMER } from '../constants/disclaimer'
import { INITIAL_ROOMS } from '../constants/initialLayout'
import { buildTemplate } from '../constants/templates'
import { checklistHtml, checklistPageHtml, packHtml } from './packHtml'

const PICTURE = 'data:image/png;base64,AAAA'
const base = (extra = {}) => ({ title: 'Our flat', dateText: '26 December 2026', rooms: INITIAL_ROOMS, unit: 'ft', north: null, brief: null, floors: [{ level: 0, imageUrl: PICTURE }], housePictureUrl: PICTURE, checks: {}, qr: null, ...extra })
const html = (extra) => packHtml(base(extra))
const dom = (text) => new DOMParser().parseFromString(text, 'text/html')

describe('packHtml', () => {
  it('is a page of its own, titled with the design, set for A4 on its side', () => {
    const text = html()
    expect(text.startsWith('<!doctype html>')).toBe(true)
    expect(dom(text).title).toBe('Our flat — plan pack')
    expect(text).toMatch(/@page \{ size: A4 landscape/)
  })

  it('has the cover, the plan, the 3D picture, the rooms, the doors and windows, the shopping list and the checklist, in that order', () => {
    const headings = [...dom(html()).querySelectorAll('section h1, section h2')].map((h) => h.textContent)
    expect(headings).toEqual(['Our flat', 'The brief', 'Plan', '3D view', 'Rooms and areas', 'Doors and windows', 'Shopping list and quantities', 'Measuring checklist'])
  })

  it('has the shopping list and quantities in it, counted from the plan, with an empty Price column', () => {
    const section = [...dom(html()).querySelectorAll('section')].find((s) => s.querySelector('h2')?.textContent === 'Shopping list and quantities')
    expect(section.querySelectorAll('table.bill').length).toBeGreaterThan(3)
    expect(section.textContent).toMatch(/Counted from your plan/)
    expect(section.querySelector('th.price').textContent).toBe('Price')
    expect(section.querySelector('td.price').textContent).toBe('')
  })

  it('puts the not-a-construction-drawing note on the page for every printed page to repeat', () => {
    const note = dom(html()).querySelector('.disclaimer')
    expect(note.textContent).toBe(DISCLAIMER)
    expect(note.textContent).toMatch(/not a construction drawing/)
    expect(html()).toMatch(/\.disclaimer \{ margin: 3mm 0 0;/)
  })

  it('starts each section on a page of its own, without a blank page at the end', () => {
    const text = html()
    expect(text).toMatch(/\.page \{ break-after: page; \}/)
    expect(text).toMatch(/\.page:last-of-type \{ break-after: auto; \}/)
    expect(text).toMatch(/tr, figure \{ break-inside: avoid; \}/)
  })

  it('shows the pictures it was given, one plan page for each floor', () => {
    const rooms = [...INITIAL_ROOMS, { ...INITIAL_ROOMS[0], id: 'up', name: 'Upstairs bedroom', level: 1 }]
    const page = dom(html({ rooms, floors: [{ level: 0, imageUrl: PICTURE }, { level: 1, imageUrl: PICTURE }] }))
    expect([...page.querySelectorAll('section h2')].map((h) => h.textContent)).toEqual(['The brief', 'Plan: Ground floor', 'Plan: Level 1', '3D view', 'Rooms and areas', 'Doors and windows', 'Shopping list and quantities', 'Measuring checklist'])
    expect(page.querySelectorAll('figure img')).toHaveLength(3)
  })

  it('says plainly when a picture could not be made, and still has its page', () => {
    const page = dom(html({ floors: [], housePictureUrl: null }))
    expect(page.querySelectorAll('figure img')).toHaveLength(0)
    expect([...page.querySelectorAll('.missing')].map((m) => m.textContent)).toEqual([
      "The picture of this floor couldn't be added. Open the 2D plan in HomeVision and make the pack again.",
      "The 3D picture couldn't be added. Open the 3D view in HomeVision and make the pack again.",
    ])
  })

  it('writes the brief on the cover, answer by answer, and says so when there is none', () => {
    const withBrief = dom(html({ brief: { adults: 2, children: 1, mustHave: 'A pooja room\nParking for two cars', budget: '40 to 50 lakh' } }))
    expect([...withBrief.querySelectorAll('.brief dt')].map((d) => d.textContent)).toEqual(['Who will live here', 'Must-haves', 'Budget, roughly'])
    expect(withBrief.querySelector('.brief dl').textContent).toContain('2 adults, 1 child')
    expect(withBrief.querySelector('.brief dd:nth-of-type(2)').textContent).toBe('A pooja room\nParking for two cars')
    expect(dom(html()).querySelector('.brief').textContent).toMatch(/No brief has been written/)
  })

  it('never lets what a person wrote run as part of the page', () => {
    const evil = '<img src=x onerror=alert(1)><script>alert(2)</script>'
    const text = html({ title: evil, brief: { mustHave: evil, questions: evil }, checks: { 'room:1': { done: true, measured: evil } } })
    const page = dom(text)
    expect(page.querySelector('script')).toBeNull()
    expect(page.querySelectorAll('img[onerror]')).toHaveLength(0)
    expect(text).not.toContain('<img src=x')
    expect(page.querySelector('.brief dd').textContent).toBe(evil) // (it is there as words)
  })

  it('lists every room with its size and areas, and the area figures of the Area card', () => {
    const page = dom(html())
    const rows = [...page.querySelectorAll('section:nth-of-type(4) tbody tr')].map((tr) => tr.textContent)
    expect(rows.some((row) => row.startsWith('Living Room'))).toBe(true)
    expect(rows.some((row) => row.startsWith('Bedroom 1 (L-shaped)'))).toBe(true)
    const areaTable = page.querySelectorAll('section:nth-of-type(4) table')[1]
    expect(areaTable.textContent).toMatch(/Whole home.*sq ft.*sq ft/)
  })

  it('has a row for each door and window, numbered, with the sill of the windows', () => {
    const page = dom(html())
    const rows = [...page.querySelectorAll('section:nth-of-type(5) tbody tr')]
    expect(rows).toHaveLength(16)
    expect(rows[0].firstElementChild.textContent).toBe('D1')
    expect(rows[rows.length - 1].firstElementChild.textContent).toMatch(/^W\d+$/)
    expect(rows[rows.length - 1].textContent).toMatch(/\d+\.\d+ft/)
    expect(rows[0].textContent).toContain('On the bottom wall of Bedroom 1')
  })

  it('says so when there are no doors or windows', () => {
    const page = dom(html({ rooms: [{ id: 1, name: 'Shell', x: 0, y: 0, width: 4, height: 3, shape: 'rect' }] }))
    expect(page.querySelector('section:nth-of-type(5)').textContent).toMatch(/no doors or windows/)
  })

  it('states the units and which way north points, when it is set', () => {
    const page = dom(html({ north: 40, unit: 'm' }))
    expect(page.querySelector('figcaption').textContent).toMatch(/in metres/)
    expect(page.querySelector('figcaption').textContent).toMatch(/North points 40°/)
    expect(dom(html()).querySelector('figcaption').textContent).toMatch(/North is not set/)
  })

  it('has the link and QR code of a design shared online, only when there is one', () => {
    const qr = { imageUrl: PICTURE, link: 'https://homevision.example/?design=abc' }
    expect(dom(html({ qr })).querySelector('.scan small').textContent).toBe(qr.link)
    expect(dom(html()).querySelector('.scan')).toBeNull()
  })

  it('works for a ready-made home with several floors and shapes', () => {
    const rooms = buildTemplate('3bhk')
    expect(() => html({ rooms, floors: [] })).not.toThrow()
  })

  it('has the two buttons the page is wired to from outside (it holds no script of its own)', () => {
    const page = dom(html())
    expect(page.getElementById('pack-print')).not.toBeNull()
    expect(page.getElementById('pack-close')).not.toBeNull()
    expect(page.querySelectorAll('script')).toHaveLength(0)
    expect(html()).not.toMatch(/\son[a-z]+=/i)
  })
})

describe('the measuring checklist page', () => {
  it('has a box and a blank line for each thing to measure, and the plan\'s figure beside it', () => {
    const page = dom(checklistHtml(INITIAL_ROOMS, 'ft'))
    const rows = [...page.querySelectorAll('tbody tr:not(.group)')]
    expect(rows.length).toBe(36)
    expect(rows.every((row) => row.querySelector('.box') && row.querySelector('.blank'))).toBe(true)
    expect(page.body.textContent).toMatch(/The plan says|Measured on site/)
  })

  it('shows what has been ticked and written', () => {
    const page = dom(checklistHtml(INITIAL_ROOMS, 'ft', { 'house:0:width': { done: true, measured: '43 ft 4 in' } }))
    const row = [...page.querySelectorAll('tbody tr')].find((tr) => tr.textContent.includes('Overall width'))
    expect(row.querySelector('.box').textContent).toBe('✓')
    expect(row.querySelector('.filled').textContent).toBe('43 ft 4 in')
  })

  it('is a page on its own with the same note on it', () => {
    const page = dom(checklistPageHtml({ title: 'Our flat', dateText: '26 December 2026', rooms: INITIAL_ROOMS, unit: 'ft', checks: {} }))
    expect(page.title).toBe('Our flat — measuring checklist')
    expect(page.querySelector('.disclaimer').textContent).toBe(DISCLAIMER)
    expect(page.querySelectorAll('h2')).toHaveLength(1)
  })
})

// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { INITIAL_ROOMS } from '../constants/initialLayout'
import { planQuantities } from './quantities'
import { quantitiesHtml } from './quantitiesHtml'
import { quantitiesPageHtml } from './packHtml'

const WALLS = { top: true, bottom: true, left: true, right: true }
const room = (extra) => ({ id: 1, name: 'Hall', x: 0, y: 0, width: 5, height: 4, shape: 'rect', walls: { ...WALLS }, wallColors: {}, wallColor: '#f5f0eb', floorColor: '#c8a882', doors: [], windows: [], pictures: [], interiorWalls: [], furniture: [], ...extra })
const dom = (text) => new DOMParser().parseFromString(text, 'text/html')

describe('quantitiesHtml', () => {
  const page = dom(`<body>${quantitiesHtml(planQuantities(INITIAL_ROOMS, 'ft'))}</body>`)

  it('is one section with a heading and a table for each list that has lines', () => {
    expect(page.querySelectorAll('section.page')).toHaveLength(1)
    expect(page.querySelector('section h2').textContent).toBe('Shopping list and quantities')
    expect([...page.querySelectorAll('section h3')].map((h) => h.textContent)).toEqual(['Floors', 'Walls', 'Paint', 'Doors', 'Windows', 'Stairs', 'Furniture and fittings'])
    expect(page.querySelectorAll('table.bill')).toHaveLength(6) // (the sample home has no stairs: that list says so instead)
    expect(page.body.textContent).toContain('There are no stairs on the plan.')
  })

  it('has an empty Price column to fill in, a line to write on in every row', () => {
    page.querySelectorAll('table.bill').forEach((table) => {
      const heads = [...table.querySelectorAll('thead th')].map((h) => h.textContent)
      expect(heads).toEqual(['Item', 'Size', 'Where, and notes', 'Quantity', 'Price'])
      table.querySelectorAll('tbody tr:not(.group)').forEach((row) => {
        expect(row.querySelector('td.price .blank')).not.toBeNull()
        expect(row.querySelector('td.price').textContent).toBe('')
      })
    })
  })

  it('says it is counted from the plan, has no prices and adds nothing for waste', () => {
    const text = page.body.textContent
    expect(text).toContain('Check every figure on site')
    expect(text).toMatch(/There are no prices here/)
    expect(text).toMatch(/nothing added for waste/)
    expect(text).toContain('Lengths are in ft, areas in sq ft and volumes in cu ft.')
  })

  it('writes the quantities with their units, the colours as swatches, and the furniture under its groups', () => {
    const quantities = [...page.querySelectorAll('table.bill td.num')].map((td) => td.textContent)
    expect(quantities.some((text) => /sq ft$/.test(text))).toBe(true)
    expect(quantities.some((text) => /cu ft$/.test(text))).toBe(true)
    expect(quantities.some((text) => /^1 pc$/.test(text))).toBe(true)
    expect(page.querySelectorAll('.swatch').length).toBeGreaterThan(5)
    expect([...page.querySelectorAll('tr.group th')].map((th) => th.textContent)).toEqual(expect.arrayContaining(['Living & dining', 'Bedroom']))
  })

  it('keeps what a person typed from becoming markup', () => {
    const hostile = room({ name: '<img src=x onerror=alert(1)>', furniture: [{ id: 'f', type: 'sofa', label: '<script>alert(2)</script>', x: 0, y: 0, width: 2, depth: 1, height: 1, rotation: 0 }] })
    const text = quantitiesHtml(planQuantities([hostile], 'm'))
    expect(text).not.toContain('<img')
    expect(text).not.toContain('<script')
    const made = dom(`<body>${text}</body>`)
    expect(made.querySelector('img')).toBeNull()
    expect(made.querySelector('script')).toBeNull()
    expect(made.body.textContent).toContain('<img src=x onerror=alert(1)>')
  })

  it('says so when there is nothing to count', () => {
    expect(dom(`<body>${quantitiesHtml(planQuantities([], 'ft'))}</body>`).body.textContent).toContain('nothing to count yet')
  })
})

describe('the page on its own', () => {
  it('is titled with the design, has the print buttons and the not-a-construction-drawing note', () => {
    const made = dom(quantitiesPageHtml({ title: 'Our flat', dateText: '26 December 2026', rooms: INITIAL_ROOMS, unit: 'm' }))
    expect(made.title).toBe('Our flat — shopping list and quantities')
    expect(made.getElementById('pack-print')).not.toBeNull()
    expect(made.querySelector('.disclaimer').textContent).toMatch(/not a construction drawing/)
    expect(made.body.textContent).toContain('Lengths are in m, areas in m² and volumes in m³.')
    expect(made.querySelectorAll('script')).toHaveLength(0)
  })
})

import { describe, expect, it } from 'vitest'
import { INITIAL_ROOMS } from '../constants/initialLayout'
import { priceEstimate } from './costEstimate'
import { costHtml, costPageHtml } from './costHtml'
import { emptyRates } from './costRates'
import { roomQuantities } from './roomQuantities'

const WALLS = { top: true, bottom: true, left: true, right: true }
const room = (extra) => ({ id: 1, name: 'Hall', x: 0, y: 0, width: 5, height: 4, shape: 'rect', walls: { ...WALLS }, wallColors: {}, wallColor: '#f5f0eb', floorColor: '#c8a882', doors: [], windows: [], pictures: [], interiorWalls: [], furniture: [], ...extra })
const settingsWith = (rates, extra = {}) => ({ ...emptyRates(), ...extra, rates: Object.fromEntries(Object.entries(rates).map(([key, [low, high]]) => [key, { low, high }])) })
const html = (rooms, settings, unit = 'ft') => costHtml(priceEstimate(roomQuantities(rooms), settings, unit), settings)

describe('the printed cost estimate', () => {
  const settings = settingsWith({ 'floor:plain': [85, 95], paintIn: [20, 24] }, { name: 'Pune', note: 'From the March quote.\nLabour included.' })
  const page = html(INITIAL_ROOMS, settings)

  it('says it is indicative only, in a line of its own, near the top', () => {
    expect(page).toContain('Indicative only \u2014 not a quote.')
    expect(page.indexOf('Indicative only')).toBeLessThan(page.indexOf('<h3>By room</h3>'))
  })

  it('has the range, a table of the rooms with the home total, and a table for each room', () => {
    expect(page).toMatch(/class="range">\u20B9[\d,]+ to \u20B9[\d,]+</)
    expect(page).toContain('Home total')
    expect(page.match(/<div class="room">/g)).toHaveLength(INITIAL_ROOMS.length)
    expect(page.match(/<table/g).length).toBe(INITIAL_ROOMS.length + 2) // (the rooms, a table for each room, the rates used)
  })

  it('groups the rupee amounts the Indian way, and other symbols in threes', () => {
    const big = settingsWith({ 'floor:plain': [100000, 120000] })
    expect(html([room({ width: 30, height: 30 })], big, 'm')).toMatch(/\u20B9\d,\d{2},\d{2},\d{3}/)
    expect(html([room({ width: 30, height: 30 })], { ...big, symbol: '$' }, 'm')).toMatch(/\$\d{2},\d{3},\d{3}/)
  })

  it('lists the rates used, and says they were typed in', () => {
    expect(page).toContain('The rates used')
    expect(page).toContain('Typed in by the person who made this estimate')
    expect(page).toContain('Rate set:</b> Pune')
  })

  it('has the inclusions and exclusions, written from what was counted, and the note', () => {
    expect(page).toContain('What the figure covers')
    expect(page).toContain('Counted, but with no rate, so not in the figure')
    expect(page).toContain('What it does not cover')
    expect(page).toContain('Land, and what it costs to buy it.')
    expect(page).toContain('From the March quote.\nLabour included.')
  })

  it('shows only the count, and says to type rates, when there are none', () => {
    const none = html(INITIAL_ROOMS, emptyRates())
    expect(none).toContain('No rates typed')
    expect(none).toContain('Type your own rates (from a quote or your contractor) to see a cost range.')
    expect(none).not.toContain('The rates used')
    expect(none).toContain('no rate')
    expect(none).toContain('Indicative only')
  })

  it('says there is nothing to count for an empty plan', () => {
    expect(html([], emptyRates())).toContain('nothing to count yet')
  })

  it('keeps what a person typed from becoming a page: names and the note are escaped', () => {
    const evil = settingsWith({ 'floor:plain': [1, 2] }, { name: '<img src=x onerror=alert(1)>', note: '<script>alert(2)</script>' })
    const made = html([room({ name: '</td><script>alert(3)</script>' })], evil)
    expect(made).not.toMatch(/<script>alert|<img src=x/)
    expect(made).toContain('&lt;script&gt;alert(2)&lt;/script&gt;')
    expect(made).toContain('&lt;img src=x onerror=alert(1)&gt;')
  })

  it('is a whole page with the print toolbar and the not-a-construction-drawing note, and nothing that runs', () => {
    const whole = costPageHtml({ title: 'Beach <house>', dateText: '1 January 2027', rooms: INITIAL_ROOMS, unit: 'ft', settings })
    expect(whole.startsWith('<!doctype html>')).toBe(true)
    expect(whole).toContain('<title>Beach &lt;house&gt; \u2014 cost estimate</title>')
    expect(whole).toContain('id="pack-print"')
    expect(whole).toContain('class="disclaimer"')
    expect(whole).not.toContain('<script')
  })
})

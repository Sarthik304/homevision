// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { INITIAL_ROOMS } from '../constants/initialLayout'
import { csvCell } from './quantitiesFile'
import { INDICATIVE, costColumns, costCsv, costFileName, downloadCostCsv } from './costFile'
import { priceEstimate } from './costEstimate'
import { emptyRates, rateToShown } from './costRates'
import { roomQuantities } from './roomQuantities'

const WALLS = { top: true, bottom: true, left: true, right: true }
const room = (extra) => ({ id: 1, name: 'Hall', x: 0, y: 0, width: 5, height: 4, shape: 'rect', walls: { ...WALLS }, wallColors: {}, wallColor: '#f5f0eb', floorColor: '#c8a882', doors: [], windows: [], pictures: [], interiorWalls: [], furniture: [], ...extra })
const settingsWith = (rates, extra = {}) => ({ ...emptyRates(), ...extra, rates: Object.fromEntries(Object.entries(rates).map(([key, [low, high]]) => [key, { low, high }])) })
const estimateOf = (rooms, settings, unit = 'ft') => priceEstimate(roomQuantities(rooms), settings, unit)

// a small reader for what a spreadsheet would make of the text: rows of cells, with quotes undone
function parse(text) {
  const rows = []
  let row = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"'
        i += 1
      } else if (ch === '"') quoted = false
      else cell += ch
    } else if (ch === '"') quoted = true
    else if (ch === ',') {
      row.push(cell)
      cell = ''
    } else if (ch === '\r' && text[i + 1] === '\n') {
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
      i += 1
    } else cell += ch
  }
  return rows
}

afterEach(() => vi.restoreAllMocks())

describe('the spreadsheet', () => {
  const settings = settingsWith({ 'floor:plain': [85, 95], paintIn: [20, 24] }, { name: 'Pune, contractor', note: 'Rates from the March quote.' })
  const estimate = estimateOf(INITIAL_ROOMS, settings, 'ft')
  const text = costCsv(estimate, settings)
  const rows = parse(text.replace(/^\uFEFF/, ''))
  const table = rows.slice(1, rows.findIndex((cells) => cells[0] === 'Home total') - 1) // (the rows of lines: between the header and the blank line before the total)

  it('starts with a byte order mark and ends every row with a line break', () => {
    expect(text.startsWith('\uFEFF')).toBe(true)
    expect(text.endsWith('\r\n')).toBe(true)
    expect(text).not.toMatch(/[^\r]\n/)
  })

  it('has a header with the symbol in it, then a row for each kind of thing in each room, all the same width', () => {
    expect(rows[0]).toEqual(['Room', 'Floor', 'Group', 'Item', 'Quantity', 'Unit', 'Low rate (\u20B9)', 'High rate (\u20B9)', 'Low cost (\u20B9)', 'High cost (\u20B9)'])
    expect(table).toHaveLength(estimate.rooms.reduce((sum, r) => sum + r.lines.length, 0))
    table.forEach((cells) => expect(cells).toHaveLength(10))
  })

  it('writes quantities, rates and costs as plain numbers, with no symbol or commas, so a spreadsheet can add them up', () => {
    const priced = table.filter((cells) => cells[8] !== '')
    expect(priced.length).toBeGreaterThan(5)
    priced.forEach((cells) => {
      ;[4, 6, 7, 8, 9].forEach((i) => expect(String(Number(cells[i])), cells.join()).toBe(cells[i]))
      expect(Number(cells[8])).toBeLessThanOrEqual(Number(cells[9]))
    })
    const painted = table.find((cells) => cells[3] === 'Inside paint')
    expect(painted.slice(5, 8)).toEqual(['sq ft', String(rateToShown('area', 20, 'ft')), String(rateToShown('area', 24, 'ft'))]) // (the rates were kept per square metre: the file says them per sq ft, as the plan shows them)
  })

  it('leaves the rate and the cost empty for what has no rate, so it is not taken for free', () => {
    const unpriced = table.filter((cells) => cells[3] === 'Outside paint')
    expect(unpriced.length).toBeGreaterThan(0)
    unpriced.forEach((cells) => expect(cells.slice(6)).toEqual(['', '', '', '']))
  })

  it('adds the lines up to the home total, which is the range', () => {
    const total = rows.find((cells) => cells[0] === 'Home total')
    expect(Number(total[8])).toBe(estimate.low)
    expect(Number(total[9])).toBe(estimate.high)
    expect(table.reduce((sum, cells) => sum + (Number(cells[8]) || 0), 0)).toBe(estimate.low)
    expect(table.reduce((sum, cells) => sum + (Number(cells[9]) || 0), 0)).toBe(estimate.high)
  })

  it('says it is indicative, what the rate set is, what was left out, and the note', () => {
    const words = rows.map((cells) => cells[0])
    expect(words).toContain(INDICATIVE)
    expect(words).toContain('Rate set: Pune, contractor')
    expect(words).toContain('Note: Rates from the March quote.')
    expect(words.some((w) => /^Counted but left out, because no rate was typed: /.test(w))).toBe(true)
  })

  it('has no money in it, only the count, when there are no rates', () => {
    const none = parse(costCsv(estimateOf(INITIAL_ROOMS, emptyRates()), emptyRates()).replace(/^\uFEFF/, ''))
    const lines = none.slice(1, none.findIndex((cells) => cells[0] === 'Home total') - 1)
    expect(lines.length).toBeGreaterThan(10)
    lines.forEach((cells) => expect(cells.slice(6)).toEqual(['', '', '', '']))
    expect(none.find((cells) => cells[0] === 'Home total').slice(8)).toEqual(['', ''])
  })

  it('names the floor only when there are several, and has no symbol in the headings when none was chosen', () => {
    const two = estimateOf([room(), room({ id: 2, name: 'Upstairs', level: 1 })], emptyRates(), 'm')
    expect(parse(costCsv(two, emptyRates()))[1].slice(0, 2)).toEqual(['Hall', 'Ground floor'])
    expect(costColumns('').slice(6)).toEqual(['Low rate', 'High rate', 'Low cost', 'High cost'])
    expect(costColumns('$')[8]).toBe('Low cost ($)')
  })
})

describe('what looks like a formula', () => {
  it('stays text: in a room name, the rate set name and the note, as in the shopping list', () => {
    const settings = settingsWith({ 'floor:plain': [1, 2] }, { name: '=HYPERLINK("http://evil","x")', note: '+1+1' })
    const made = costCsv(estimateOf([room({ name: '=1+1' }), room({ id: 2, name: '@cmd', x: 5 }), room({ id: 3, name: '-2+3', x: 10 })], settings, 'm'), settings)
    const cells = parse(made).flat()
    ;[...cells].filter((cell) => /^[=+\-@]/.test(cell)).forEach((cell) => expect(cell).toMatch(/^[-+]?\d/)) // (nothing but plain numbers starts with a sign)
    expect(made).toContain("'=1+1")
    expect(made).toContain("'@cmd")
    expect(made).toContain("'-2+3")
    expect(cells.some((cell) => cell.startsWith('Rate set: =HYPERLINK'))).toBe(true) // (it is after words, so it can never start a formula)
  })

  it('uses the same cell writing as the shopping list', () => {
    expect(csvCell('=1+1')).toBe("'=1+1")
  })
})

describe('the file', () => {
  it('is named after the plan', () => {
    expect(costFileName('My floor plan')).toBe('my-floor-plan-cost-estimate.csv')
    expect(costFileName('  Beach house #2! ')).toBe('beach-house-2-cost-estimate.csv')
    expect(costFileName('')).toBe('floor-plan-cost-estimate.csv')
    expect(costFileName(undefined)).toBe('floor-plan-cost-estimate.csv')
  })

  it('is handed to the browser as a csv file with the name, and says so', () => {
    let blob = null
    let name = null
    URL.createObjectURL = vi.fn((made) => ((blob = made), 'blob:x'))
    URL.revokeObjectURL = vi.fn()
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function click() {
      name = this.download
    })
    const result = downloadCostCsv({ name: 'Beach house', estimate: estimateOf(INITIAL_ROOMS, emptyRates()), settings: emptyRates() })
    expect(result).toEqual({ ok: true, name: 'beach-house-cost-estimate.csv' })
    expect(name).toBe('beach-house-cost-estimate.csv')
    expect(blob.type).toBe('text/csv;charset=utf-8')
  })

  it('does not make a file for an empty plan, and says why when the browser fails', () => {
    expect(downloadCostCsv({ name: 'x', estimate: estimateOf([], emptyRates()), settings: emptyRates() })).toEqual({ ok: false, reason: 'empty' })
    URL.createObjectURL = vi.fn(() => {
      throw new Error('no')
    })
    expect(downloadCostCsv({ name: 'x', estimate: estimateOf(INITIAL_ROOMS, emptyRates()), settings: emptyRates() })).toEqual({ ok: false, reason: 'failed' })
  })
})

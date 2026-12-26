// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { INITIAL_ROOMS } from '../constants/initialLayout'
import { planQuantities } from './quantities'
import { CSV_COLUMNS, csvCell, downloadQuantitiesCsv, quantitiesCsv, quantitiesFileName } from './quantitiesFile'

const WALLS = { top: true, bottom: true, left: true, right: true }
const room = (extra) => ({ id: 1, name: 'Hall', x: 0, y: 0, width: 5, height: 4, shape: 'rect', walls: { ...WALLS }, wallColors: {}, wallColor: '#f5f0eb', floorColor: '#c8a882', doors: [], windows: [], pictures: [], interiorWalls: [], furniture: [], ...extra })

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

describe('csvCell', () => {
  it('leaves plain text and numbers as they are', () => {
    expect(csvCell('Living Room')).toBe('Living Room')
    expect(csvCell(12.5)).toBe('12.5')
    expect(csvCell(0)).toBe('0')
    expect(csvCell('')).toBe('')
    expect(csvCell(undefined)).toBe('')
    expect(csvCell(NaN)).toBe('')
  })

  it('quotes text with a comma, a quote or a line break, and doubles the quotes in it', () => {
    expect(csvCell('Bedroom 1, Living Room')).toBe('"Bedroom 1, Living Room"')
    expect(csvCell('The "big" room')).toBe('"The ""big"" room"')
    expect(csvCell('one\ntwo')).toBe('"one\ntwo"')
  })

  it('does not let a name be read as a formula', () => {
    ;['=1+1', '+SUM(A1)', '-2', '@cmd', '=HYPERLINK("http://x","y")'].forEach((name) => {
      const cell = csvCell(name)
      expect(cell.replace(/^"/, '').startsWith("'")).toBe(true)
    })
    expect(csvCell('=HYPERLINK("http://x","y")')).toBe('"\'=HYPERLINK(""http://x"",""y"")"')
  })
})

describe('quantitiesCsv', () => {
  const bill = planQuantities(INITIAL_ROOMS, 'ft')
  const text = quantitiesCsv(bill)
  const rows = parse(text.replace(/^\uFEFF/, ''))

  it('starts with a byte order mark so Excel reads the signs, and ends every row with a line break', () => {
    expect(text.startsWith('\uFEFF')).toBe(true)
    expect(text.endsWith('\r\n')).toBe(true)
    expect(text).not.toMatch(/[^\r]\n/)
  })

  it('has a header and an empty Price column to fill in', () => {
    expect(rows[0]).toEqual(CSV_COLUMNS)
    expect(rows[0][rows[0].length - 1]).toBe('Price')
    expect(rows.slice(1).every((cells) => cells[cells.length - 1] === '')).toBe(true)
  })

  it('has a row for every line of every list, each the same width, with the quantity as a plain number and its unit apart', () => {
    const lines = bill.sections.flatMap((s) => s.rows)
    expect(rows.length - 1).toBe(lines.length) // (and the header)
    rows.slice(1).forEach((cells) => expect(cells).toHaveLength(CSV_COLUMNS.length))
    const floor = rows.find((cells) => cells[0] === 'Floors')
    expect(Number(floor[6])).toBeGreaterThan(0)
    expect(floor[7]).toBe('sq ft')
    expect(String(Number(floor[6]))).toBe(floor[6]) // (no thousands commas: a spreadsheet would read them as text)
  })

  it('keeps names with commas whole, and the signs ×, ² and ³', () => {
    const odd = planQuantities([room({ name: 'Kids, "play" room', furniture: [{ id: 'a', type: 'sofa', label: 'Sofa', x: 0, y: 0, width: 2, depth: 0.9, height: 0.8, rotation: 0 }] })], 'm')
    const made = parse(quantitiesCsv(odd).replace(/^\uFEFF/, ''))
    expect(made.find((cells) => cells[0] === 'Floors')[5]).toBe('Kids, "play" room')
    expect(made.find((cells) => cells[2] === 'Sofa')[3]).toBe('2 × 0.9 × 0.8 m')
    expect(made.find((cells) => cells[0] === 'Floors')[7]).toBe('m²')
    expect(made.find((cells) => cells[1].startsWith('Walls') && cells[7] === 'm³')).toBeTruthy()
  })

  it('keeps a room named like a formula from running as one', () => {
    const made = quantitiesCsv(planQuantities([room({ name: '=1+1' })], 'm'))
    expect(made).toContain("'=1+1")
    expect(parse(made).some((cells) => cells[5] === '=1+1')).toBe(false)
  })

  it('has only the header when nothing is on the plan', () => {
    expect(quantitiesCsv(planQuantities([], 'ft'))).toBe(`\uFEFF${CSV_COLUMNS.join(',')}\r\n`)
  })
})

describe('the file', () => {
  it('is named after the plan', () => {
    expect(quantitiesFileName('My floor plan')).toBe('my-floor-plan-quantities.csv')
    expect(quantitiesFileName('  Beach house #2! ')).toBe('beach-house-2-quantities.csv')
    expect(quantitiesFileName('')).toBe('floor-plan-quantities.csv')
    expect(quantitiesFileName(undefined)).toBe('floor-plan-quantities.csv')
  })

  it('is handed to the browser as a csv file with the name, and says so', () => {
    let blob = null
    let name = null
    URL.createObjectURL = vi.fn((made) => ((blob = made), 'blob:x'))
    URL.revokeObjectURL = vi.fn()
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function click() {
      name = this.download
    })
    const result = downloadQuantitiesCsv({ name: 'Beach house', bill: planQuantities(INITIAL_ROOMS, 'ft') })
    expect(result).toEqual({ ok: true, name: 'beach-house-quantities.csv' })
    expect(name).toBe('beach-house-quantities.csv')
    expect(blob.type).toBe('text/csv;charset=utf-8')
  })

  it('does not make a file for an empty plan, and says why when the browser fails', () => {
    expect(downloadQuantitiesCsv({ name: 'x', bill: planQuantities([], 'ft') })).toEqual({ ok: false, reason: 'empty' })
    URL.createObjectURL = vi.fn(() => {
      throw new Error('no')
    })
    expect(downloadQuantitiesCsv({ name: 'x', bill: planQuantities(INITIAL_ROOMS, 'ft') })).toEqual({ ok: false, reason: 'failed' })
  })
})

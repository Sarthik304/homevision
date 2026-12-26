// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import CostEstimateDialog from './CostEstimateDialog'
import useHouseStore from '../../store/useHouseStore'
import { INITIAL_ROOMS } from '../../constants/initialLayout'
import { getColors } from '../../theme'
import { RATES_KEY, readRates } from '../../utils/costRates'

const color = getColors(false)
const open = (onClose = () => {}) => render(<CostEstimateDialog onClose={onClose} color={color} />)
const field = (label) => screen.getByLabelText(label)
const type = (label, value) => fireEvent.change(field(label), { target: { value } })
const openGroup = (name) => fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${name}`) }))
const range = () => document.querySelector('[data-range]')?.textContent ?? null

beforeEach(() => {
  localStorage.clear()
  useHouseStore.setState({ rooms: INITIAL_ROOMS, unit: 'ft', activeView: '2d', walking: false })
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('with no rates typed', () => {
  it('says plainly to type your own rates, and still shows what is counted in each room', () => {
    open()
    expect(screen.getByText('Cost estimate')).toBeInTheDocument()
    expect(screen.getByText('Type your own rates (from a quote or your contractor) to see a cost range.')).toBeInTheDocument()
    expect(range()).toBeNull()
    const rooms = screen.getByRole('table', { name: 'Cost by room, low and high' })
    expect(within(rooms).getByText('Living Room')).toBeInTheDocument()
    expect(within(rooms).getAllByText(/sq ft of floor/).length).toBe(INITIAL_ROOMS.length) // (the quantities of every room, with no prices anywhere)
    expect(within(rooms).getByText('Home total')).toBeInTheDocument()
    expect(document.body.textContent).not.toMatch(/\u20B9\d/)
  })

  it('says it is indicative only and that there are no built-in prices, in plain words', () => {
    open()
    expect(screen.getByText(/Indicative only/)).toBeInTheDocument()
    expect(screen.getByText(/not a quote/)).toBeInTheDocument()
    expect(screen.getByText(/HomeVision has no prices of its own\. You type your own rates/)).toBeInTheDocument()
  })

  it('opens the first group of rates, with the other groups folded, and every field labelled', () => {
    open()
    expect(screen.getByRole('button', { name: /^Floors/ })).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('button', { name: /^Walls and paint/ })).toHaveAttribute('aria-expanded', 'false')
    expect(field('Wood planks floor, low rate per sq ft')).toBeInTheDocument()
    expect(field('Wood planks floor, high rate per sq ft')).toBeInTheDocument()
    expect(screen.queryByLabelText('Inside paint, low rate per sq ft')).toBeNull() // (folded away)
    openGroup('Walls and paint')
    expect(field('Inside paint, low rate per sq ft')).toBeInTheDocument()
    expect(field('Brick or block walls (one face), high rate per sq ft')).toBeInTheDocument()
  })

  it('lists only the groups that the plan has something in (the sample home has no stairs)', () => {
    open()
    ;['Floors', 'Walls and paint', 'Doors', 'Windows', 'Furniture and fittings'].forEach((name) => expect(screen.getByRole('button', { name: new RegExp(`^${name}`) })).toBeInTheDocument())
    expect(screen.queryByRole('button', { name: /^Stairs/ })).toBeNull()
  })

  it('lists what it counted but could not price, and what it never covers', () => {
    open()
    expect(screen.getByText('Counted, but with no rate, so not in the figure')).toBeInTheDocument()
    expect(screen.getByText('Nothing yet: no rate is typed, so nothing is priced.')).toBeInTheDocument()
    expect(screen.getByText('Land, and what it costs to buy it.')).toBeInTheDocument()
    expect(screen.getByText(/Tax \(such as GST\)/)).toBeInTheDocument()
  })

  it('writes nothing to the browser until a rate is typed', () => {
    open()
    expect(localStorage.getItem(RATES_KEY)).toBeNull()
  })
})

describe('with one rate typed', () => {
  it('gives one figure, the same low and high, in rupees grouped the Indian way', () => {
    open()
    type('Wood planks floor, low rate per sq ft', '1000')
    expect(range()).toMatch(/^\u20B9[\d,]+$/)
    expect(range()).toMatch(/^\u20B94[,\d]{9,}$|^\u20B9[0-9]{1},[0-9]{2},[0-9]{3}$/) // (45.3 m2 of wood, 1000 a sq ft: about 4.9 lakh)
    expect(screen.getByText(/It covers only what has a rate: \d+ kinds of thing counted in the plan have no rate/)).toBeInTheDocument()
  })

  it('does the same with the one rate in the high box', () => {
    open()
    type('Wood planks floor, high rate per sq ft', '1000')
    const high = range()
    cleanup()
    localStorage.clear()
    open()
    type('Wood planks floor, low rate per sq ft', '1000')
    expect(range()).toBe(high)
  })

  it('shows the rate in each room only for the rooms that have that floor, and leaves the rest without a figure', () => {
    open()
    type('Wood planks floor, low rate per sq ft', '100')
    const rooms = screen.getByRole('table', { name: 'Cost by room, low and high' })
    expect(within(rooms).getAllByText('\u2014').length).toBeGreaterThan(2) // (rooms with no wood floor have nothing priced)
    expect(within(rooms).getAllByText(/^\u20B9/).length).toBeGreaterThan(2)
  })
})

describe('with a low and a high rate typed', () => {
  it('gives a range from low to high for the home, the rooms and each line', () => {
    open()
    type('Wood planks floor, low rate per sq ft', '100')
    type('Wood planks floor, high rate per sq ft', '150')
    expect(range()).toMatch(/^\u20B9[\d,]+ to \u20B9[\d,]+$/)
    const [low, high] = range().match(/\d[\d,]*/g).map((n) => Number(n.replace(/,/g, '')))
    expect(high).toBeGreaterThan(low)
    expect(Math.abs(high / low - 1.5)).toBeLessThan(0.001) // (150 against 100)
    const rooms = screen.getByRole('table', { name: 'Cost by room, low and high' })
    fireEvent.click(within(rooms).getAllByRole('button', { name: /Show what is counted/ })[0])
    expect(within(rooms).getAllByText(/ at 100 to 150 per sq ft/).length).toBeGreaterThan(0)
  })

  it('adds the rooms up to the home total shown', () => {
    open()
    type('Wood planks floor, low rate per sq ft', '100')
    type('Wood planks floor, high rate per sq ft', '150')
    openGroup('Walls and paint')
    type('Inside paint, low rate per sq ft', '12.5')
    type('Inside paint, high rate per sq ft', '16')
    const rooms = screen.getByRole('table', { name: 'Cost by room, low and high' })
    const rows = within(rooms).getAllByRole('row').slice(1)
    const numbers = (row) => [...row.querySelectorAll('td')].map((td) => Number(td.textContent.replace(/[^\d]/g, '')) || 0)
    const total = numbers(rows[rows.length - 1])
    const sum = rows.slice(0, -1).reduce((acc, row) => [acc[0] + numbers(row)[0], acc[1] + numbers(row)[1]], [0, 0])
    expect(total).toEqual(sum)
    expect(total[1]).toBeGreaterThan(total[0])
    expect(range()).toBe(`\u20B9${total[0].toLocaleString('en-IN')} to \u20B9${total[1].toLocaleString('en-IN')}`)
  })

  it('prices a rate of nothing, and lets it be set back to empty', () => {
    open()
    type('Wood planks floor, low rate per sq ft', '0')
    expect(range()).toBe('\u20B90')
    type('Wood planks floor, low rate per sq ft', '')
    expect(range()).toBeNull()
    expect(screen.getByText('Type your own rates (from a quote or your contractor) to see a cost range.')).toBeInTheDocument()
  })

  it('does not fight typing: a decimal point, an empty field and commas are left as typed until the field is left', () => {
    open()
    const low = field('Wood planks floor, low rate per sq ft')
    fireEvent.focus(low)
    fireEvent.change(low, { target: { value: '85.' } })
    expect(low).toHaveValue('85.')
    fireEvent.change(low, { target: { value: '85.5' } })
    expect(low).toHaveValue('85.5')
    fireEvent.change(low, { target: { value: '1,2' } })
    expect(low).toHaveValue('1,2')
    fireEvent.change(low, { target: { value: '12abc' } }) // (a letter is not taken)
    expect(low).toHaveValue('1,2')
    fireEvent.change(low, { target: { value: '' } })
    expect(low).toHaveValue('')
    fireEvent.change(low, { target: { value: '85.' } })
    fireEvent.blur(low)
    expect(low).toHaveValue('85')
    expect(readRates().rates['floor:wood'].low).toBeCloseTo(85 / 0.09290304, 6) // (kept per square metre, so the unit never changes the money)
  })

  it('keeps a rate that is far too big down to the most there is', () => {
    open()
    type('Wood planks floor, low rate per sq ft', '99999999999999')
    expect(readRates().rates['floor:wood'].low).toBe(100000000)
  })
})

describe('the currency', () => {
  it('starts with the rupee and changes only the symbol and the grouping, nothing is converted', () => {
    open()
    type('Wood planks floor, low rate per sq ft', '100000')
    const rupees = range()
    expect(rupees).toMatch(/^\u20B9\d{1,2}(,\d{2})*,\d{3}$/)
    fireEvent.change(screen.getByLabelText('Currency symbol'), { target: { value: '$' } })
    const dollars = range()
    expect(dollars).toMatch(/^\$\d{1,3}(,\d{3})+$/)
    expect(dollars.replace(/\D/g, '')).toBe(rupees.replace(/\D/g, ''))
    fireEvent.change(screen.getByLabelText('Currency symbol'), { target: { value: '' } })
    expect(range()).toMatch(/^\d{1,3}(,\d{3})+$/)
    expect(readRates().symbol).toBe('')
  })

  it('offers the rupee, dollar, pound, euro and no symbol', () => {
    open()
    expect([...screen.getByLabelText('Currency symbol').options].map((o) => o.text)).toEqual(['\u20B9 Rupee', '$ Dollar', '\u00A3 Pound', '\u20AC Euro', 'No symbol'])
  })
})

describe('keeping the rates', () => {
  it('keeps the rates, symbol, rate set name and note in this browser, and nowhere else', () => {
    open()
    type('Wood planks floor, low rate per sq ft', '100')
    fireEvent.change(screen.getByLabelText('Currency symbol'), { target: { value: '\u00A3' } })
    fireEvent.change(screen.getByLabelText('Rate set name (optional)'), { target: { value: 'Pune' } })
    fireEvent.change(screen.getByLabelText(/Your own note/), { target: { value: 'March quote' } })
    expect(Object.keys(localStorage)).toEqual(['homevision:rates'])
    expect(readRates()).toMatchObject({ symbol: '\u00A3', name: 'Pune', note: 'March quote' })
    expect(screen.getByText(/kept in this browser only, signed in or not/)).toBeInTheDocument()
    expect(screen.getByText(/not part of your plan, your plan link or your saved designs/)).toBeInTheDocument()
  })

  it('comes back as it was left when the dialog is opened again', () => {
    const { unmount } = open()
    type('Wood planks floor, low rate per sq ft', '100')
    type('Wood planks floor, high rate per sq ft', '120')
    fireEvent.change(screen.getByLabelText('Rate set name (optional)'), { target: { value: 'Pune' } })
    const first = range()
    unmount()
    open()
    expect(range()).toBe(first)
    expect(screen.getByLabelText('Rate set name (optional)')).toHaveValue('Pune')
    expect(screen.getByRole('button', { name: /^Floors/ })).toHaveAttribute('aria-expanded', 'false') // (rates are typed already: nothing is opened for you)
    expect(screen.getByRole('button', { name: /^Floors/ })).toHaveTextContent('1 of 3 typed')
    openGroup('Floors')
    expect(field('Wood planks floor, low rate per sq ft')).toHaveValue('100')
    expect(field('Wood planks floor, high rate per sq ft')).toHaveValue('120')
  })

  it('reads damaged rates as no rates, and never as a price', () => {
    localStorage.setItem(RATES_KEY, JSON.stringify({ symbol: 'x', rates: { 'floor:wood': { low: '100', high: -5 }, paintIn: { low: 1e300 } } }))
    open()
    expect(range()).toBeNull()
    expect(screen.getByText('Type your own rates (from a quote or your contractor) to see a cost range.')).toBeInTheDocument()
  })

  it('says so when this browser will not keep them, and they still work', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full')
    })
    open()
    type('Wood planks floor, low rate per sq ft', '100')
    expect(screen.getByText(/This browser would not keep them/)).toBeInTheDocument()
    expect(range()).toMatch(/^\u20B9/)
  })

  it('clears every rate only after asking, and keeps the name, symbol and note', () => {
    open()
    type('Wood planks floor, low rate per sq ft', '100')
    fireEvent.change(screen.getByLabelText('Rate set name (optional)'), { target: { value: 'Pune' } })
    fireEvent.click(screen.getByRole('button', { name: 'Clear all rates' }))
    expect(screen.getByText('Clear all 1 rate?')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Keep them' }))
    expect(range()).not.toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Clear all rates' }))
    fireEvent.click(screen.getByRole('button', { name: 'Yes, clear them' }))
    expect(range()).toBeNull()
    expect(screen.getByRole('status')).toHaveTextContent('Your rates are cleared.')
    expect(readRates()).toMatchObject({ name: 'Pune', rates: {} })
    expect(screen.queryByRole('button', { name: 'Clear all rates' })).toBeNull() // (nothing left to clear)
  })
})

describe('the unit of the plan', () => {
  it('asks for area rates per sq ft, per m² or per yd², and per sq ft for a plan in inches', () => {
    ;[
      ['ft', 'sq ft'],
      ['m', 'm\u00b2'],
      ['yd', 'yd\u00b2'],
      ['in', 'sq ft'],
    ].forEach(([unit, per]) => {
      useHouseStore.setState({ unit })
      const { unmount } = open()
      expect(field(`Wood planks floor, low rate per ${per}`)).toBeInTheDocument()
      unmount()
    })
  })

  it('keeps the money the same when the unit changes: 85 a sq ft is about 915 a m²', () => {
    open()
    type('Wood planks floor, low rate per sq ft', '85')
    const inFeet = range()
    cleanup()
    useHouseStore.setState({ unit: 'm' })
    open()
    openGroup('Floors')
    expect(range()).toBe(inFeet)
    expect(Number(field('Wood planks floor, low rate per m\u00b2').value)).toBeCloseTo(914.9, 1)
  })
})

describe('furniture', () => {
  it('has a rate for all other furniture, used by every kind with no rate of its own, and its own rate for a kind', () => {
    open()
    openGroup('Furniture and fittings')
    type('All other furniture, low rate each', '1000')
    const all = range()
    type('Bed, low rate each', '5000')
    expect(range()).not.toBe(all)
    expect(screen.getByText('Used for any piece below that has no rate of its own')).toBeInTheDocument()
  })
})

describe('inclusions and exclusions', () => {
  it('say what the figure covers once a rate is typed, from what was counted', () => {
    open()
    type('Wood planks floor, low rate per sq ft', '100')
    expect(screen.getByText(/Wood planks floor \(\d[\d,.]* sq ft\)/)).toBeInTheDocument()
    expect(screen.getByText('What the figure covers')).toBeInTheDocument()
    expect(screen.getByText('What it does not cover')).toBeInTheDocument()
  })

  it('keeps the person\'s own note, in the box under them', () => {
    open()
    const box = screen.getByLabelText(/Your own note/)
    expect(box).toHaveAttribute('maxLength', '600')
    fireEvent.change(box, { target: { value: 'Labour included' } })
    expect(readRates().note).toBe('Labour included')
  })
})

describe('print and spreadsheet', () => {
  it('opens the printable page with the rooms and the rates, and says plainly when the browser blocks it', () => {
    const sheet = { document: { open: vi.fn(), write: vi.fn(), close: vi.fn() }, addEventListener: vi.fn() }
    const opener = vi.spyOn(window, 'open').mockReturnValue(sheet)
    open()
    type('Wood planks floor, low rate per sq ft', '100')
    fireEvent.click(screen.getByRole('button', { name: 'Print, or save as PDF' }))
    expect(opener).toHaveBeenCalledTimes(1)
    const html = sheet.document.write.mock.calls[0][0]
    expect(html).toContain('Cost estimate')
    expect(html).toContain('Indicative only \u2014 not a quote.')
    expect(html).toContain('Wood planks floor')
    opener.mockReturnValue(null)
    fireEvent.click(screen.getByRole('button', { name: 'Print, or save as PDF' }))
    expect(screen.getByRole('status')).toHaveTextContent('Your browser blocked the new window. Allow pop-ups for this site, then try again.')
  })

  it('downloads a spreadsheet and says what it was called', () => {
    let name = null
    URL.createObjectURL = vi.fn(() => 'blob:x')
    URL.revokeObjectURL = vi.fn()
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function click() {
      name = this.download
    })
    open()
    fireEvent.click(screen.getByRole('button', { name: 'Download as a spreadsheet' }))
    expect(name).toBe('my-floor-plan-cost-estimate.csv')
    expect(screen.getByRole('status')).toHaveTextContent('Saved as my-floor-plan-cost-estimate.csv. Open it in Excel or Google Sheets.')
  })

  it('says so when the file could not be made', () => {
    URL.createObjectURL = vi.fn(() => {
      throw new Error('no')
    })
    open()
    fireEvent.click(screen.getByRole('button', { name: 'Download as a spreadsheet' }))
    expect(screen.getByRole('status')).toHaveTextContent("Couldn't make the file. Try again.")
  })
})

describe('an empty plan', () => {
  it('says there is nothing to estimate, with no rates, print or download, and a way out', () => {
    useHouseStore.setState({ rooms: [] })
    const onClose = vi.fn()
    open(onClose)
    expect(screen.getByText(/There is nothing to estimate yet/)).toBeInTheDocument()
    expect(screen.queryByLabelText('Currency symbol')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Download as a spreadsheet' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Print, or save as PDF' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(onClose).toHaveBeenCalled()
  })
})

describe('on a phone', () => {
  it('has buttons a finger can hit, fields the keyboard can type a decimal in, and closes with Done', () => {
    const onClose = vi.fn()
    open(onClose)
    ;['Print, or save as PDF', 'Download as a spreadsheet', 'Done'].forEach((label) => expect(screen.getByRole('button', { name: label }).style.minHeight).toBe('44px'))
    screen.getAllByRole('button', { name: /Show what is counted/ }).forEach((b) => expect(b.style.minHeight).toBe('44px'))
    expect(screen.getByRole('button', { name: /^Floors/ }).style.minHeight).toBe('44px')
    expect(field('Wood planks floor, low rate per sq ft')).toHaveAttribute('inputmode', 'decimal')
    fireEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(onClose).toHaveBeenCalled()
  })
})

// The rates for the cost estimate: what the person types as the price of each kind of thing (from a quote, or their contractor), and
// the few choices that go with them (the currency symbol, a name for the set of rates, a note for the printed page).
// There are NO prices in HomeVision: they differ from place to place, so the rates start empty and are only ever the person's own.
// Like the camera angles saved in Views, this is a choice of the browser: it is kept in this browser's localStorage and NEVER put in the
// plan, the plan link, the plan file or a saved design, so it is the same signed in or out. Storage can be blocked or full: then the
// rates still work until the page is closed, and `writeRates` says they were not kept.
//
// A rate is stored per SQUARE METRE (areas) or per piece (counts), whatever unit the plan is shown in, and only converted for showing and
// typing, so changing the unit never changes the money. Framework-free, for testing.
import { fromDisplayLength } from './units'

export const RATES_KEY = 'homevision:rates'
export const MAX_RATE = 100000000 // the most a rate can be (per square metre, or per piece)
export const MAX_NAME = 60
export const MAX_NOTE = 600
export const MAX_RATE_KEYS = 400
export const DEFAULT_SYMBOL = '\u20B9'
// the currency symbols to choose from: a symbol is only written beside the numbers, nothing is converted
export const SYMBOLS = [
  { symbol: '\u20B9', label: '\u20B9 Rupee' },
  { symbol: '$', label: '$ Dollar' },
  { symbol: '\u00A3', label: '\u00A3 Pound' },
  { symbol: '\u20AC', label: '\u20AC Euro' },
  { symbol: '', label: 'No symbol' },
]

const KEY_PATTERN = /^[a-z0-9][a-z0-9:_.-]{0,59}$/i

export const emptyRates = () => ({ symbol: DEFAULT_SYMBOL, name: '', note: '', rates: {} })

// a rate that can be used: a finite number from nothing up to the most there is; anything else is no rate (null)
export const cleanRate = (value) => (typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= MAX_RATE ? value : null)

// text from a person: only text, no control characters (a note keeps its line breaks), not longer than `max`
export function cleanText(value, max, lines = false) {
  if (typeof value !== 'string') return ''
  const text = lines ? value.replace(/\r\n?/g, '\n') : value
  // eslint-disable-next-line no-control-regex
  const plain = text.replace(lines ? /[\u0000-\u0009\u000B-\u001F\u007F]/g : /[\u0000-\u001F\u007F]/g, ' ')
  return (lines ? plain : plain.replace(/\s+/g, ' ')).trim().slice(0, max)
}

// anything kept earlier (or damaged, or written by hand) -> rates that are safe to use: a known symbol, short text, and only rates that are
// real numbers, each as { low, high } with the one that was not typed as null
export function cleanRates(raw) {
  const out = emptyRates()
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out
  if (typeof raw.symbol === 'string' && SYMBOLS.some((s) => s.symbol === raw.symbol)) out.symbol = raw.symbol
  out.name = cleanText(raw.name, MAX_NAME)
  out.note = cleanText(raw.note, MAX_NOTE, true)
  if (raw.rates && typeof raw.rates === 'object' && !Array.isArray(raw.rates)) {
    Object.entries(raw.rates)
      .slice(0, MAX_RATE_KEYS)
      .forEach(([key, entry]) => {
        if (!KEY_PATTERN.test(key) || !entry || typeof entry !== 'object' || Array.isArray(entry)) return
        const low = cleanRate(entry.low)
        const high = cleanRate(entry.high)
        if (low !== null || high !== null) out.rates[key] = { low, high }
      })
  }
  return out
}

export function readRates() {
  try {
    return cleanRates(JSON.parse(localStorage.getItem(RATES_KEY)))
  } catch {
    return emptyRates()
  }
}

// -> true when it was kept in this browser
export function writeRates(rates) {
  try {
    localStorage.setItem(RATES_KEY, JSON.stringify(cleanRates(rates)))
    return true
  } catch {
    return false
  }
}

// the rates with `key`'s `side` ('low' or 'high') set to `value` (a number or null); a kind with neither side left has no rate at all
export function withRate(rates, key, side, value) {
  const current = rates.rates[key] ?? { low: null, high: null }
  const entry = { ...current, [side]: cleanRate(value) }
  const { [key]: _gone, ...rest } = rates.rates // eslint-disable-line no-unused-vars
  return { ...rates, rates: entry.low === null && entry.high === null ? rest : { ...rest, [key]: entry } }
}

export const rateCount = (rates) => Object.keys(rates.rates).length

// ---- the unit a rate is typed and shown in

// An area rate is typed per square of the plan's unit (m², sq ft, yd²). A plan in inches shows rates per square foot: nobody prices a
// floor per square inch.
export const rateUnit = (unit) => (unit === 'in' ? 'ft' : unit)

const squareMetres = (unit) => fromDisplayLength(1, rateUnit(unit)) ** 2 // how many square metres one square of the unit is

// a stored rate -> the number shown in the field (per area of the unit, or per piece), kept to 4 decimals: 85 stays 85 after a round trip
export function rateToShown(measure, stored, unit) {
  const shown = measure === 'area' ? stored * squareMetres(unit) : stored
  return Math.round(shown * 1e4) / 1e4
}

// the number typed in the field -> the rate to keep (per square metre, or per piece)
export const rateFromShown = (measure, shown, unit) => (measure === 'area' ? shown / squareMetres(unit) : shown)

// the text a field shows for a stored rate: nothing for no rate
export const rateText = (measure, stored, unit) => (stored === null || stored === undefined ? '' : String(rateToShown(measure, stored, unit)))

// text typed into a rate field -> { ok: true, value: number | null } (null: nothing typed yet, or only a point), or { ok: false } for text
// that is not a number. Commas and spaces are ignored, so "1,200" and "1 200" work.
export function parseRateText(text) {
  const plain = String(text ?? '').replace(/[,\s]/g, '')
  if (plain === '' || plain === '.') return { ok: true, value: null }
  if (!/^\d*\.?\d*$/.test(plain)) return { ok: false }
  const value = Number(plain)
  return Number.isFinite(value) ? { ok: true, value } : { ok: false }
}

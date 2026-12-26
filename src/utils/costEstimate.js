// The cost estimate: what the plan is made of, room by room (roomQuantities.js), times the person's OWN rates (costRates.js). There are no
// built-in prices and nothing here knows what anything costs: with no rates typed it only counts, and says so. For each kind of thing the
// person types a low and a high rate (one rate alone is both); the estimate is the counted amount times each, added up:
//   - a line is a room's amount of one kind of thing times its rate, worked out from the exact amount and rounded to a whole unit of money,
//     so that the lines add up exactly to the room's figure, and the rooms to the home's;
//   - a kind of furniture with no rate of its own takes the "all other furniture" rate, if one is typed;
//   - anything counted that has no rate is left OUT of the figure, and said so (the figure covers only what is priced);
//   - a low rate above the high one is swapped, so the range always runs from low to high.
// Framework-free, for testing.
import { inUnit, quantityText, unitText } from './quantities'
import { OTHER_FURNITURE, GROUPS, groupTitle } from './roomQuantities'
import { rateToShown, rateUnit } from './costRates'

// the rate that applies to a kind of thing -> { low, high, own } or null for no rate. `own` is false for furniture that takes the "all other" rate.
export function rateOf(key, rates) {
  const pairOf = (entry) => {
    if (!entry || (entry.low == null && entry.high == null)) return null
    const a = entry.low ?? entry.high
    const b = entry.high ?? entry.low
    return { low: Math.min(a, b), high: Math.max(a, b) }
  }
  const own = pairOf(rates[key])
  if (own) return { ...own, own: true }
  const other = key.startsWith('furn:') ? pairOf(rates[OTHER_FURNITURE]) : null
  return other ? { ...other, own: false } : null
}

const pieces = (n, one, many) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`

// what is counted in a room, in a few words: "142.3 sq ft of floor · 2 doors · 3 windows · 5 pieces of furniture"
function summaryOf(lines, shownUnit) {
  const sum = (group) => lines.filter((l) => l.group === group).reduce((total, l) => total + l.raw, 0)
  const floor = sum('floors')
  const parts = [
    floor > 0 ? `${quantityText('area', inUnit('area', floor, shownUnit), shownUnit)} ${unitText('area', shownUnit)} of floor` : '',
    sum('doors') > 0 ? pieces(sum('doors'), 'door', 'doors') : '',
    sum('windows') > 0 ? pieces(sum('windows'), 'window', 'windows') : '',
    sum('stairs') > 0 ? pieces(sum('stairs'), 'staircase', 'staircases') : '',
    sum('furniture') > 0 ? pieces(sum('furniture'), 'piece of furniture', 'pieces of furniture') : '',
  ].filter(Boolean)
  return parts.length > 0 ? parts.join(' \u00b7 ') : 'Nothing counted'
}

// -> { unit, symbol, empty, any, low, high, rooms, categories, left, ratesUsed }
//   unit        the unit the areas and area rates are shown in (a plan in inches shows square feet)
//   any         whether at least one thing has a rate: when not, low and high are null and only the amounts are shown
//   rooms       [{ id, name, floorName, summary, low, high, lines }]: `low` and `high` are null for a room with nothing priced;
//               a line has what roomQuantities.js gives and qty, shown (the amount as written), rateLow and rateHigh (per area of `unit`, or
//               per piece; null for no rate), via ('other' for a piece priced by the "all other" rate) and low, high (money, null with no rate)
//   categories  each kind of thing over the whole home, with its amount and what it costs
//   left        the kinds of thing that are counted but have no rate, so are not in the figure: [{ key, label, group }]
export function priceEstimate(counts, settings, unit = 'ft') {
  const shownUnit = rateUnit(unit)
  const symbol = settings.symbol
  if (counts.empty) return { unit: shownUnit, symbol, empty: true, any: false, low: null, high: null, rooms: [], categories: [], left: [] }
  const rates = settings.rates
  const rooms = counts.rooms.map((room) => {
    const lines = room.lines.map((line) => {
      const rate = rateOf(line.key, rates)
      const qty = inUnit(line.measure, line.raw, shownUnit)
      const qtyText = quantityText(line.measure, qty, shownUnit)
      const unitLabel = line.measure === 'area' ? unitText('area', shownUnit) : qty === 1 ? 'pc' : 'pcs'
      return {
        ...line,
        qty,
        qtyText,
        unitLabel,
        shown: `${qtyText} ${unitLabel}`,
        rateLow: rate ? rateToShown(line.measure, rate.low, unit) : null,
        rateHigh: rate ? rateToShown(line.measure, rate.high, unit) : null,
        via: rate && !rate.own ? 'other' : '',
        low: rate ? Math.round(line.raw * rate.low) : null,
        high: rate ? Math.round(line.raw * rate.high) : null,
      }
    })
    const priced = lines.filter((l) => l.low !== null)
    return {
      id: room.id,
      name: room.name,
      floorName: room.floorName,
      summary: summaryOf(room.lines, shownUnit),
      low: priced.length > 0 ? priced.reduce((sum, l) => sum + l.low, 0) : null,
      high: priced.length > 0 ? priced.reduce((sum, l) => sum + l.high, 0) : null,
      lines,
    }
  })
  const categories = counts.categories.map((category) => {
    const lines = rooms.flatMap((room) => room.lines).filter((l) => l.key === category.key)
    const rate = rateOf(category.key, rates)
    const qty = inUnit(category.measure, category.raw, shownUnit)
    const qtyText = quantityText(category.measure, qty, shownUnit)
    const unitLabel = category.measure === 'area' ? unitText('area', shownUnit) : qty === 1 ? 'pc' : 'pcs'
    return {
      ...category,
      qty,
      shown: `${qtyText} ${unitLabel}`,
      unitLabel,
      priced: rate !== null,
      via: rate && !rate.own ? 'other' : '',
      rateLow: rate ? rateToShown(category.measure, rate.low, unit) : null,
      rateHigh: rate ? rateToShown(category.measure, rate.high, unit) : null,
      low: rate ? lines.reduce((sum, l) => sum + l.low, 0) : null,
      high: rate ? lines.reduce((sum, l) => sum + l.high, 0) : null,
    }
  })
  const any = categories.some((c) => c.priced)
  return {
    unit: shownUnit,
    symbol,
    empty: false,
    any,
    low: any ? rooms.reduce((sum, room) => sum + (room.low ?? 0), 0) : null,
    high: any ? rooms.reduce((sum, room) => sum + (room.high ?? 0), 0) : null,
    rooms,
    categories,
    left: categories.filter((c) => !c.priced).map(({ key, label, group }) => ({ key, label, group })),
  }
}

// ---- inclusions and exclusions, in plain words

// what the figure never covers, whatever was counted
export const NOT_COVERED = [
  'Land, and what it costs to buy it.',
  'Approvals, permissions, and government or municipal fees.',
  'Fees of an architect, designer or engineer.',
  'Foundations, the structure and the roof, and anything else the plan does not draw.',
  'Plaster, ceilings, skirting, and door and window frames.',
  'Electrical and plumbing work, and fixtures and fittings beyond the pieces counted.',
  'Labour, unless the rates you typed already include it.',
  'Tax (such as GST), delivery and transport.',
  'Waste, cutting and breakage: nothing is added to what the drawing needs, so ask your supplier how much extra to allow.',
  'Price changes between now and when you buy.',
]

const MANY = 4 // kinds named before "and N more"

function listText(items) {
  const shown = items.slice(0, MANY).join(', ')
  return items.length > MANY ? `${shown} and ${items.length - MANY} more` : shown
}

// what the figure covers and what it leaves out, written from what was counted and priced
// -> { covered: [{ group, title, text }], left: [{ group, title, text }], notCovered: [string] }
export function coverage(estimate) {
  const covered = []
  const left = []
  GROUPS.forEach(({ key }) => {
    const inGroup = estimate.categories.filter((c) => c.group === key)
    const priced = inGroup.filter((c) => c.priced)
    const unpriced = inGroup.filter((c) => !c.priced)
    const written = (c) => (c.measure === 'area' ? `${c.label} (${c.shown})` : `${c.label} \u00d7${c.qty}`)
    if (priced.length > 0) covered.push({ group: key, title: groupTitle(key), text: listText(priced.map(written)) })
    if (unpriced.length > 0) left.push({ group: key, title: groupTitle(key), text: listText(unpriced.map(written)) })
  })
  return { covered, left, notCovered: NOT_COVERED }
}

// "3 kinds of thing counted in the plan have no rate, so they are not in this figure." (or that everything counted is in it)
export function leftSentence(estimate) {
  const n = estimate.left.length
  if (n === 0) return 'It covers everything counted in the plan.'
  return `It covers only what has a rate: ${n === 1 ? '1 kind of thing counted in the plan has' : `${n} kinds of thing counted in the plan have`} no rate, so ${n === 1 ? 'it is' : 'they are'} not in it.`
}

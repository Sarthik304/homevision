// Writing money: a symbol the person chose and the digits grouped the way it is read at home: 12,34,567 with the rupee, 1,234,567 with
// any other symbol or none. Nothing is converted between currencies. Whole units only: these are rough figures. Framework-free.

// "1234567" -> "12,34,567" (the last three digits, then pairs)
const indian = (digits) => (digits.length <= 3 ? digits : `${digits.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${digits.slice(-3)}`)
const western = (digits) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',')

// a whole number of money, grouped (no symbol)
export function groupDigits(value, symbol) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '\u2014'
  const digits = String(Math.abs(Math.round(value)))
  return `${value < 0 ? '-' : ''}${symbol === '\u20B9' ? indian(digits) : western(digits)}`
}

// "₹12,34,567" / "$1,234" / "1,234" for no symbol; "—" for no number
export function formatMoney(value, symbol) {
  const text = groupDigits(value, symbol)
  return text === '\u2014' ? text : `${text.startsWith('-') ? '-' : ''}${symbol}${text.replace(/^-/, '')}`
}

// "₹12,34,567 to ₹14,00,000", or just one figure when the two are the same
export function formatRange(low, high, symbol) {
  if (low === null || high === null) return '\u2014'
  return low === high ? formatMoney(low, symbol) : `${formatMoney(low, symbol)} to ${formatMoney(high, symbol)}`
}

// "₹12,345 – ₹13,000" for a line in a narrow list, one figure when both are the same, "no rate" when nothing is priced
export function formatSpan(low, high, symbol) {
  if (low === null || high === null) return 'no rate'
  return low === high ? formatMoney(low, symbol) : `${formatMoney(low, symbol)} \u2013 ${formatMoney(high, symbol)}`
}

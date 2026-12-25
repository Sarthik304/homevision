// the name for a copy of a design: "Plan A" -> "Plan A copy", and if that is taken, "Plan A copy 2", "Plan A copy 3"…
// (a copy of a copy stays "Plan A copy 2", not "Plan A copy copy")
export function copyName(name, existingNames = []) {
  const base = `${(name ?? '').replace(/ copy( \d+)?$/i, '').trim() || 'Untitled design'} copy`
  const taken = new Set(existingNames.map((n) => (n ?? '').trim().toLowerCase()))
  if (!taken.has(base.toLowerCase())) return base
  for (let n = 2; ; n += 1) {
    if (!taken.has(`${base} ${n}`.toLowerCase())) return `${base} ${n}`
  }
}

// the longest name a design is given (the database allows more; this is what the app has always allowed)
export const MAX_DESIGN_NAME = 80

// a name typed for a design -> { name } (trimmed, inner runs of spaces made single) or { error } saying what to change
export function checkDesignName(input) {
  const name = (input ?? '').replace(/\s+/g, ' ').trim()
  if (!name) return { error: 'Give the design a name.' }
  if (name.length > MAX_DESIGN_NAME) return { error: `A name can be up to ${MAX_DESIGN_NAME} characters. This one is ${name.length}.` }
  return { name }
}

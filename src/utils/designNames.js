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

// Where the card of the first-run tour goes. It must never sit on the thing it is explaining, so each place it could go (beside the
// target on any side, or docked to an edge of the screen) is tried in the order the step prefers, and the first that leaves the target
// uncovered and fits on screen is taken. When nothing leaves it fully uncovered (the plan itself fills the screen on a phone), the
// place that covers the least of it is taken.
//
// A rect is { left, top, width, height } in screen pixels. `size` is the card's { width, height }; `insets` is the room kept free
// at each edge of the screen (notch, home bar, the top bar) as { top, right, bottom, left }.

const area = (rect) => Math.max(0, rect.width) * Math.max(0, rect.height)
const right = (rect) => rect.left + rect.width
const bottom = (rect) => rect.top + rect.height

export function overlapArea(a, b) {
  const width = Math.min(right(a), right(b)) - Math.max(a.left, b.left)
  const height = Math.min(bottom(a), bottom(b)) - Math.max(a.top, b.top)
  return width > 0 && height > 0 ? width * height : 0
}

// the smallest rect holding all of these (null for none)
export function unionRect(rects) {
  const list = rects.filter(Boolean)
  if (list.length === 0) return null
  const left = Math.min(...list.map((r) => r.left))
  const top = Math.min(...list.map((r) => r.top))
  return { left, top, width: Math.max(...list.map(right)) - left, height: Math.max(...list.map(bottom)) - top }
}

// the part of a rect that is on screen (null when none of it is)
export function clipToScreen(rect, viewport) {
  if (!rect) return null
  const left = Math.max(0, rect.left)
  const top = Math.max(0, rect.top)
  const width = Math.min(viewport.width, right(rect)) - left
  const height = Math.min(viewport.height, bottom(rect)) - top
  return width > 0 && height > 0 ? { left, top, width, height } : null
}

export const PLACEMENTS = ['below', 'above', 'right', 'left', 'dock-bottom', 'dock-top', 'dock-right', 'dock-left']

// `avoid` lists other rects the card should keep off if it can (controls that sit over the plan), as a second wish after the target.
// -> { left, top, placement, overlap } (overlap: how many square pixels of the target the card covers, 0 when it covers none)
export function placeCard({ target, size, viewport, insets = {}, order = PLACEMENTS, avoid = [], gap = 14, pad = 6, margin = 10 }) {
  const edge = { top: (insets.top ?? 0) + margin, right: (insets.right ?? 0) + margin, bottom: (insets.bottom ?? 0) + margin, left: (insets.left ?? 0) + margin }
  const minLeft = edge.left
  const maxLeft = Math.max(minLeft, viewport.width - edge.right - size.width)
  const minTop = edge.top
  const maxTop = Math.max(minTop, viewport.height - edge.bottom - size.height)
  const clampLeft = (value) => Math.min(maxLeft, Math.max(minLeft, value))
  const clampTop = (value) => Math.min(maxTop, Math.max(minTop, value))
  const others = avoid.filter(Boolean)
  const bumpsInto = (left, top) => others.reduce((sum, rect) => sum + overlapArea({ left, top, width: size.width, height: size.height }, rect), 0)

  if (!target) return { left: clampLeft((viewport.width - size.width) / 2), top: maxTop, placement: 'dock-bottom', overlap: 0 }

  const keepClear = { left: target.left - pad, top: target.top - pad, width: target.width + pad * 2, height: target.height + pad * 2 }
  const centreX = target.left + target.width / 2
  const centreY = target.top + target.height / 2
  // each place the card could go, with the ways of sliding along it (centred on the target, then to either end of the screen)
  const across = (top, room) => [centreX - size.width / 2, maxLeft, minLeft].map((left) => ({ left: clampLeft(left), top, room }))
  const down = (left, room) => [centreY - size.height / 2, maxTop, minTop].map((top) => ({ left, top: clampTop(top), room }))
  const options = {
    below: across(bottom(target) + pad + gap, bottom(target) + pad + gap + size.height <= viewport.height - edge.bottom),
    above: across(target.top - pad - gap - size.height, target.top - pad - gap - size.height >= edge.top),
    right: down(right(target) + pad + gap, right(target) + pad + gap + size.width <= viewport.width - edge.right),
    left: down(target.left - pad - gap - size.width, target.left - pad - gap - size.width >= edge.left),
    'dock-bottom': across(maxTop, true),
    'dock-top': across(minTop, true),
    'dock-right': down(maxLeft, true),
    'dock-left': down(minLeft, true),
  }

  const tries = []
  for (const placement of order) {
    for (const option of options[placement] ?? []) {
      if (!option.room) continue
      const overlap = overlapArea({ left: option.left, top: option.top, width: size.width, height: size.height }, keepClear)
      tries.push({ left: option.left, top: option.top, placement, overlap, bumps: bumpsInto(option.left, option.top) })
    }
  }
  // the first that covers neither the target nor the other controls; failing that, the first that leaves the target clear;
  // failing that, the one that covers the least of it
  const pick = tries.find((t) => t.overlap === 0 && t.bumps === 0) ?? tries.find((t) => t.overlap === 0)
  if (pick) return { left: pick.left, top: pick.top, placement: pick.placement, overlap: 0 }
  const least = tries.reduce((best, t) => (!best || t.overlap < best.overlap || (t.overlap === best.overlap && t.bumps < best.bumps) ? t : best), null)
  return least ? { left: least.left, top: least.top, placement: least.placement, overlap: least.overlap } : { left: clampLeft(centreX - size.width / 2), top: maxTop, placement: 'dock-bottom', overlap: area(target) }
}

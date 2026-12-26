const MARGIN = 8 // px kept clear of the window's edges

// where to put a menu of `size` opened by a click at `at`: its corner at the click, but folded back over the click when it would run
// off the right or the bottom, and never outside the window (a menu taller than the window sits at the top, where it can be reached)
export function placeMenu(at, size, viewport, margin = MARGIN) {
  const fit = (start, length, available) => {
    const flipped = start + length + margin > available ? start - length : start
    return Math.max(margin, Math.min(flipped, available - length - margin))
  }
  return { x: fit(at.x, size.width, viewport.width), y: fit(at.y, size.height, viewport.height) }
}

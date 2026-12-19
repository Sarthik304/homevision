const MARGIN = 8 // px kept clear of the container's edges

// Keeps one axis of a popup inside its container. Pinning to the near edge comes last, so a popup
// taller or wider than the container (a phone in landscape) sits at the top/left instead of
// being pushed off-screen where it can't be reached.
function fitAxis(position, size, available) {
  return Math.max(MARGIN, Math.min(position, available - size - MARGIN))
}

// where to put a popup of `size` that wants its top-left at `wanted`, inside `container` (all px)
export function placePopup(wanted, size, container) {
  return {
    x: fitAxis(wanted.x, size.width, container.width),
    y: fitAxis(wanted.y, size.height, container.height),
  }
}

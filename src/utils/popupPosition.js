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

// Style that makes a popup scroll instead of being cut off: it may be no taller than the room left
// below its top edge, and whatever doesn't fit scrolls inside it. `contain` keeps the scroll from
// carrying on into the page once the end is reached, and `pan-y` lets a finger scroll it even though
// the plan/3D view behind it turns touch gestures off.
export function scrollablePopupStyle(top) {
  return {
    maxHeight: `calc(100% - ${top + MARGIN}px)`,
    overflowY: 'auto',
    overscrollBehavior: 'contain',
    touchAction: 'pan-y',
  }
}

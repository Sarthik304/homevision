// The 2D plan is what an SVG drawing is made from (it is drawn on a canvas that only the 2D editor has), so while the editor is on
// the screen it says it can do that here, and anything else (the Share sheet) asks through this rather than reaching into it.
let svgSaver = null

// the editor registers how to save the floor on screen as an SVG drawing; the returned function takes it back (when it goes away)
export function registerSvgSaver(save) {
  svgSaver = save
  return () => {
    if (svgSaver === save) svgSaver = null
  }
}

export const canSaveSvg = () => svgSaver !== null

// -> { ok: true, name } once the drawing has been handed to the browser, or { ok: false, reason: 'not-2d' | 'empty' | 'failed' }
export async function saveSvg() {
  if (!svgSaver) return { ok: false, reason: 'not-2d' }
  try {
    return await svgSaver()
  } catch {
    return { ok: false, reason: 'failed' }
  }
}

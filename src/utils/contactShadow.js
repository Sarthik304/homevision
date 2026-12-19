import { CanvasTexture } from 'three'

// A strip that is darkest along one edge and fades to nothing, used as the soft shadow on the floor
// beside each wall. Drawn once and shared by every wall. Its top edge (the dark one) is the wall's side.
export const CONTACT_SHADOW_STRENGTH = 0.4 // opacity at the wall

// the gradient's stops, as [position 0 (wall) .. 1 (far), opacity]: an eased fall-off, not a straight line
export function contactShadowStops(strength = CONTACT_SHADOW_STRENGTH, steps = 6) {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps
    return [t, strength * (1 - t) ** 2]
  })
}

let texture = null
export function getContactShadowTexture() {
  if (!texture) {
    const canvas = document.createElement('canvas')
    canvas.width = 4
    canvas.height = 64
    const ctx = canvas.getContext('2d')
    const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height)
    contactShadowStops().forEach(([position, opacity]) => gradient.addColorStop(position, `rgba(0,0,0,${opacity})`))
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    texture = new CanvasTexture(canvas)
  }
  return texture
}

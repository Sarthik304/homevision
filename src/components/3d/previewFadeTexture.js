import { DataTexture, LinearFilter, RGBAFormat, UnsignedByteType } from 'three'
import { patchAlpha } from '../../utils/previewFrame'

// The soft-edged patch of wall or ceiling behind a piece fixed to one, in the furniture picker's pictures (see PreviewScene.jsx): one small picture for
// each width of fade, made when first wanted and let go of with the graphics context (furniturePreviewRenderer.jsx).

const SIZE = 32 // points a side of the soft-edged patch's picture
const FADE_TEXTURES = new Map() // (fade) -> texture, one for the whole stage

// a square picture whose opacity is full in the middle and fades towards all four edges (see utils/previewFrame.js patchAlpha); it is used as an
// alpha map, which reads the green channel, and all four channels hold the same number
export function fadeTexture(fade) {
  if (!FADE_TEXTURES.has(fade)) {
    const data = new Uint8Array(SIZE * SIZE * 4)
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const value = Math.round(255 * patchAlpha((x + 0.5) / SIZE, (y + 0.5) / SIZE, fade))
        data.fill(value, (y * SIZE + x) * 4, (y * SIZE + x) * 4 + 4)
      }
    }
    const texture = new DataTexture(data, SIZE, SIZE, RGBAFormat, UnsignedByteType)
    texture.magFilter = LinearFilter
    texture.minFilter = LinearFilter
    texture.needsUpdate = true
    FADE_TEXTURES.set(fade, texture)
  }
  return FADE_TEXTURES.get(fade)
}

// lets go of the pictures made for the stage (the renderer calls it when it lets go of the graphics card, whose copies are gone with it)
export function disposeStageTextures() {
  FADE_TEXTURES.forEach((texture) => texture.dispose())
  FADE_TEXTURES.clear()
}

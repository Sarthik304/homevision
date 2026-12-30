import { RepeatWrapping, SRGBColorSpace, TextureLoader } from 'three'

// The textures of the wallpapers in the 3D view: ONE for each distinct photo, however many wall faces carry it (a phone is slow, and a photo's pixels
// are the heaviest thing on the graphics card). A wall asks for the photo's texture (`holdPaperTexture`), is told when it is ready (a photo is decoded
// in the background, so a wall shows its paint until then), and gives it back when it goes; when the last wall lets go the texture is taken off the
// graphics card and forgotten.
const cache = new Map() // src -> { texture, holders, ready: Set of callbacks }

function startLoading(src, entry) {
  new TextureLoader().load(
    src,
    (texture) => {
      texture.colorSpace = SRGBColorSpace // (a photo is in sRGB: left alone it would look washed out)
      texture.wrapS = RepeatWrapping // (a pattern repeats; a wallpaper that fills keeps its coordinates between 0 and 1)
      texture.wrapT = RepeatWrapping
      texture.anisotropy = 4 // (walls are mostly seen from the side: a modest value keeps the photo sharp at a slant without costing a phone much)
      if (entry.gone) {
        texture.dispose()
        return
      }
      entry.texture = texture
      entry.ready.forEach((callback) => callback(texture))
    },
    undefined,
    () => {} // (a photo that cannot be read leaves the wall in its paint)
  )
}

// A wall starts using a photo's texture: `onReady(texture)` is called when it is ready (at once, if it already is). Returns what to call when the wall
// stops using it.
export function holdPaperTexture(src, onReady) {
  let entry = cache.get(src)
  if (!entry) {
    entry = { texture: null, holders: 0, ready: new Set(), gone: false }
    cache.set(src, entry)
    startLoading(src, entry)
  }
  entry.holders += 1
  entry.ready.add(onReady)
  if (entry.texture) onReady(entry.texture)
  const held = entry
  let released = false
  return () => {
    if (released) return
    released = true
    held.ready.delete(onReady)
    held.holders -= 1
    if (held.holders > 0) return
    held.gone = true
    held.texture?.dispose()
    if (cache.get(src) === held) cache.delete(src)
  }
}

// the width over the height of a photo's texture (1 when it has no picture yet)
export function textureAspect(texture) {
  const image = texture?.image
  const width = image?.naturalWidth ?? image?.width
  const height = image?.naturalHeight ?? image?.height
  return width > 0 && height > 0 ? width / height : 1
}

// how many distinct photos are held right now (for testing)
export const paperTextureCount = () => cache.size

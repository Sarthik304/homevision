import { DataTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RGBAFormat, RepeatWrapping, UnsignedByteType } from 'three'
import { makeLawnData, makePlasterData } from './naturalLook'

// The noise pictures of the Natural look (see utils/naturalLook.js), as textures: ONE of each for the whole 3D view, shared by every wall, floor,
// roof and lawn that uses it (never one per element), made the first time something wants it. They are plain data, not colours (no colour space),
// laid on surfaces by the shader in utils/naturalPatch.js. `holders` counts the surfaces using one; when the last lets go it is taken off the
// graphics card (the texture itself is kept, and goes back on if a surface wants it again), as the wall finishes' pictures are.
const MAKERS = { plaster: makePlasterData, lawn: makeLawnData }
const shared = new Map() // name -> { texture, holders }

function makeTexture(name) {
  const { size, data } = MAKERS[name]()
  const texture = new DataTexture(data, size, size, RGBAFormat, UnsignedByteType)
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  texture.magFilter = LinearFilter
  texture.minFilter = LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.colorSpace = NoColorSpace // (n is a multiplier, so it is used as it is, not decoded as a colour)
  texture.anisotropy = 4
  texture.needsUpdate = true
  return texture
}

// the shared texture of a picture (made on first use); null for a name we do not have
export function sharedNaturalTexture(name) {
  if (!MAKERS[name]) return null
  if (!shared.has(name)) shared.set(name, { texture: makeTexture(name), holders: 0 })
  return shared.get(name).texture
}

// a surface starts using a picture; returns what it calls when it stops
export function holdNaturalTexture(name) {
  const entry = shared.get(name)
  if (!entry) return () => {}
  entry.holders += 1
  let held = true
  return () => {
    if (!held) return
    held = false
    entry.holders -= 1
    if (entry.holders <= 0) entry.texture.dispose()
  }
}

// how many surfaces use each picture right now, and how many pictures have been made (for testing and measuring)
export const naturalTextureHolders = () => Object.fromEntries([...shared].map(([name, entry]) => [name, entry.holders]))
export const naturalTexturesMade = () => shared.size

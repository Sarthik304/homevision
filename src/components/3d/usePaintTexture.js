import { useEffect, useMemo } from 'react'
import { holdPaintTexture, sharedPaintTexture } from '../../utils/paintTextures'

// the shared bumps texture of a textured paint finish (null for a finish with none, or for matt paint). Every wall with the same finish gets the same
// texture object, which is taken off the graphics card when the last wall using it goes (see utils/paintTextures.js).
export default function usePaintTexture(name) {
  const texture = useMemo(() => sharedPaintTexture(name), [name])
  useEffect(() => (texture ? holdPaintTexture(name) : undefined), [name, texture])
  return texture
}

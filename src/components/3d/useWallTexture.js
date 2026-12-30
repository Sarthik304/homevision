import { useEffect, useMemo } from 'react'
import { holdWallTexture, sharedWallTexture } from '../../utils/wallTextures'

// the shared texture of a wall finish (null for plain paint). Every wall with the same finish gets the same texture object, which is taken off
// the graphics card when the last wall using it goes (see utils/wallTextures.js). `seed` (optional) is another version of the same finish.
export default function useWallTexture(key, seed) {
  const texture = useMemo(() => sharedWallTexture(key, seed), [key, seed])
  useEffect(() => (texture ? holdWallTexture(key, seed) : undefined), [key, seed, texture])
  return texture
}

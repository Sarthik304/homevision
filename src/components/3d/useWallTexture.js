import { useEffect, useMemo } from 'react'
import { holdWallTexture, sharedWallTexture } from '../../utils/wallTextures'

// the shared texture of a wall finish (null for plain paint). Every wall with the same finish gets the same texture object, which is taken off
// the graphics card when the last wall using it goes (see utils/wallTextures.js)
export default function useWallTexture(key) {
  const texture = useMemo(() => sharedWallTexture(key), [key])
  useEffect(() => (texture ? holdWallTexture(key) : undefined), [key, texture])
  return texture
}

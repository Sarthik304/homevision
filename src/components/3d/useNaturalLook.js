import { useEffect, useLayoutEffect, useMemo } from 'react'
import useNaturalLookStore from '../../store/useNaturalLookStore'
import { draw } from '../../utils/naturalLook'
import { makeNaturalPatch } from '../../utils/naturalPatch'
import { holdNaturalTexture, sharedNaturalTexture } from '../../utils/naturalTextures'

// whether the 3D view wears the Natural look right now (the switch in the Sun & lights panel; on to begin with)
export const useNaturalLook = () => useNaturalLookStore((s) => s.on)

// The patch that gives a surface its variation (see utils/naturalPatch.js), for a spec from utils/naturalLook.js, or null: when the look is off, or
// when `spec` is null. Spread it on the material, so that with the look off the material is exactly what it always was:
//   <meshStandardMaterial key={patch?.key} {...patch?.props} />
// The noise picture is shared and made when first wanted; it is let go of when the last surface using it goes.
export function useNaturalPatch(spec) {
  const on = useNaturalLook()
  const text = on && spec ? JSON.stringify(spec) : null
  const name = text ? JSON.parse(text).texture : null
  const texture = useMemo(() => (name ? sharedNaturalTexture(name) : null), [name])
  useEffect(() => (name ? holdNaturalTexture(name) : undefined), [name])
  return useMemo(() => (text && texture ? makeNaturalPatch(JSON.parse(text), texture) : null), [text, texture])
}

// How one room's floor pattern (a room's own texture: wood, tile, stone, carpet) is laid with the Natural look on: from a place of its own, and with the
// boards or tiles running one way or the other, so two rooms never show the same alignment. `texture` is null for a plain floor (that one is varied
// by a patch, see utils/naturalLook.js floorSpec). The texture's own settings are put back when the look goes off or the room is drawn again.
export function useFloorLay(texture, seed) {
  const on = useNaturalLook()
  useLayoutEffect(() => {
    if (!on || !texture) return undefined
    const saved = { repeat: texture.repeat.clone(), offset: texture.offset.clone(), centre: texture.center.clone(), rotation: texture.rotation }
    const [x, y, turn] = draw(`floor-lay|${seed}`, 3)
    texture.center.set(0.5, 0.5)
    texture.offset.set(x, y)
    if (turn < 0.5) {
      texture.rotation = Math.PI / 2
      texture.repeat.set(saved.repeat.y, saved.repeat.x) // (turned a quarter, a room's width runs along what was its depth)
    }
    return () => {
      texture.repeat.copy(saved.repeat)
      texture.offset.copy(saved.offset)
      texture.center.copy(saved.centre)
      texture.rotation = saved.rotation
    }
  }, [on, texture, seed])
}

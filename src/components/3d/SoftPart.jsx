import { useEffect, useMemo } from 'react'
import { Color } from 'three'
import { holdFabricTexture, sharedFabricTexture } from '../../utils/fabricTextures'
import { holdSoftGeometry, sharedSoftGeometry } from '../../utils/softGeometry'
import { SOFT_MATERIALS } from '../../utils/softMaterials'

// One soft part of a piece of furniture (see constants/furnitureFittings.js, shape 'pad'): a cushion, a mattress, a pillow, a padded arm. It is a
// rounded, puffed shape (utils/softGeometry.js) in a cloth (utils/softMaterials.js): a woven or quilted picture for the grain, and a sheen that
// catches light at the edges the way fibres do, which is most of what makes cloth look soft. `size` is in metres.
const WHITE = new Color('#ffffff')

export default function SoftPart({ size, radius, puff, round = false, mat = 'fabric', color, castShadow = true, ...placement }) {
  const spec = SOFT_MATERIALS[mat] ?? SOFT_MATERIALS.fabric
  const options = useMemo(() => ({ radius, puff, round, tile: spec.tile }), [radius, puff, round, spec.tile])
  const sizeKey = size.join('|')
  const { key, geometry } = useMemo(() => sharedSoftGeometry(size, options), [sizeKey, options]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => holdSoftGeometry(key, geometry), [key, geometry])
  const texture = useMemo(() => sharedFabricTexture(spec.texture), [spec.texture])
  useEffect(() => holdFabricTexture(spec.texture), [spec.texture])
  const sheenColor = useMemo(() => new Color(color).lerp(WHITE, spec.sheenTint), [color, spec.sheenTint])
  return (
    <mesh geometry={geometry} castShadow={castShadow} receiveShadow {...placement}>
      <meshPhysicalMaterial
        color={color}
        map={texture}
        bumpMap={texture}
        bumpScale={spec.bump}
        roughness={spec.roughness}
        metalness={0}
        sheen={spec.sheen}
        sheenRoughness={spec.sheenRoughness}
        sheenColor={sheenColor}
      />
    </mesh>
  )
}

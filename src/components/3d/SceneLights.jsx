import { useLayoutEffect, useMemo, useRef } from 'react'
import { useThree } from '@react-three/fiber'
import { useShallow } from 'zustand/react/shallow'
import OptionalEnvironment from './OptionalEnvironment'
import useHouseStore from '../../store/useHouseStore'
import useLightStore from '../../store/useLightStore'
import { ENVIRONMENT_FILE } from '../../constants/environment'
import { sceneLight } from '../../utils/sceneLight'

const DESKTOP_SHADOW_MAP = [2048, 2048]
const MOBILE_SHADOW_MAP = [1024, 1024]
const DEFAULT_SHADOW_REACH = 30 // metres each side of the house's middle that the light's shadow covers (what it has always been)

// The sky, the sun and the soft reflected light of the 3D view, and the backdrop behind them: one place that turns what has been chosen
// (the Lighting menu, dark mode, the sun's time of day, the Night view, whether to draw shadows) into lights. With nothing chosen
// it is the same set of lights the view has always had. Reads the stores itself, so moving the time slider redraws only this, never the
// rooms. `radius` is half the size of the house (its box's diagonal): with the sun set to a time, its shadow is drawn over just that
// much ground, which keeps it sharp on the small map a phone uses.
export default function SceneLights({ workspace, radius, mobile }) {
  const { tone, darkMode, north } = useHouseStore(useShallow((s) => ({ tone: s.lightTone, darkMode: s.darkMode, north: s.north })))
  const { time, night, shadows } = useLightStore(useShallow((s) => ({ time: s.time, night: s.night, shadows: s.shadows })))
  const look = useMemo(() => sceneLight({ tone, darkMode, minutes: time, night, north, workspace }), [tone, darkMode, time, night, north, workspace])

  const sun = useRef(null)
  const invalidate = useThree((s) => s.invalidate)
  const reach = look.sunOn ? Math.min(DEFAULT_SHADOW_REACH, Math.max(10, radius + 4)) : DEFAULT_SHADOW_REACH
  const far = look.sunOn ? 110 : 80
  useLayoutEffect(() => {
    const camera = sun.current?.shadow.camera
    if (!camera) return
    camera.left = -reach
    camera.right = reach
    camera.top = reach
    camera.bottom = -reach
    camera.near = 1
    camera.far = far
    camera.updateProjectionMatrix()
    invalidate()
  }, [reach, far, invalidate])

  return (
    <>
      <color attach="background" args={[look.background]} />

      {/* sky-to-ground ambient instead of a flat fill, so unlit surfaces still read as
          "up" vs "down" the way they do outdoors */}
      <hemisphereLight color={look.sky} groundColor={look.ground} intensity={look.ambient} />

      {/* key light: the sun, the only shadow-caster. It stands where it always has until a time is chosen, then follows the time and
          north (see utils/sunModel.js). Shadows are off in the Night view (only faint moonlight is left) and when the person turned them off. */}
      <directionalLight
        ref={sun}
        position={look.sunPosition}
        intensity={look.keyPower}
        color={look.key}
        castShadow={shadows && !night}
        shadow-mapSize={mobile ? MOBILE_SHADOW_MAP : DESKTOP_SHADOW_MAP}
        shadow-bias={-0.0003}
        shadow-normalBias={0.02}
        shadow-radius={3}
      />

      {/* fill light: cool and dim, no shadow — softens the key light's shadow side the way
          bounced sky light would, instead of leaving it flat black */}
      <directionalLight position={look.fillPosition} intensity={look.fillPower} color={look.fill} />

      <OptionalEnvironment files={ENVIRONMENT_FILE} environmentIntensity={look.environment} />
    </>
  )
}

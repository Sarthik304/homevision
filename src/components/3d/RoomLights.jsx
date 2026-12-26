import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import useHouseStore from '../../store/useHouseStore'
import useLightStore from '../../store/useLightStore'
import { RoomLightContext } from './roomLightContext'
import { lampColor } from '../../utils/sceneLight'
import { MAX_LAMPS, pickLamps } from '../../utils/roomLights'
import { WALL_HEIGHT, levelElevation } from '../../constants/levels'
import { liftOf } from '../../utils/floorSpread'

// How the rooms are lit in the Night view. What a room does when its light is on is split in two, on purpose, to keep the 3D view smooth:
//   - EVERY room that is on glows with materials, which cost nothing extra to draw: its floor, its ceiling lights (or a small
//     glowing disc in the ceiling when it has none) and the glass of its windows (see Room3D.jsx, which reads the context below)
//   - the few biggest rooms that are on also get a real point light (no shadows), so that their walls and furniture are lit too.
//     Every light is paid for on every surface in every frame, so there are only 3 on a phone and 4 on a laptop, and the number of
//     lights in the scene stays the same whichever rooms are on (a light with no room is simply turned to nothing): a change in
//     the number of lights makes the 3D view rebuild every surface's shader, which is a visible stall on a phone.
// The lights exist only while the Night view is on: by day there are none, and nothing here costs anything.
const LAMP_INTENSITY = 6 // candela: about what a lit room needs to read clearly against a dark night
const LAMP_DROP = 0.4 // metres below the ceiling
const LAMP_DECAY = 1.5

function Lamps({ lamps, cap, color, gapRef }) {
  const lights = useRef([])
  // a floor lifted apart from the others (the Spread slider) takes its light with it
  useFrame(() => {
    lamps.forEach((lamp, i) => {
      lights.current[i]?.position.set(lamp.x, levelElevation(lamp.level) + liftOf(lamp.level, gapRef.current) + WALL_HEIGHT - LAMP_DROP, lamp.z)
    })
  })
  return Array.from({ length: cap }, (_, i) => {
    const lamp = lamps[i]
    return (
      <pointLight
        key={i}
        ref={(node) => {
          lights.current[i] = node
        }}
        position={lamp ? [lamp.x, levelElevation(lamp.level) + WALL_HEIGHT - LAMP_DROP, lamp.z] : [0, 0, 0]}
        color={color}
        intensity={lamp ? LAMP_INTENSITY : 0}
        distance={lamp ? lamp.reach : 1}
        decay={LAMP_DECAY}
      />
    )
  })
}

// Goes round the house's rooms (inside the group that centres the house): tells each room whether it is night and whether its light is
// on, and holds the few real lights. `rooms` are the rooms on show, `level` the floor being walked (or null), `scope` which design is open
// (its rooms' lights are kept for it), `ceilingShadows` whether the ceilings are drawn, and so may stop the sun (with a time set).
export default function RoomLights({ rooms, level = null, scope, gapRef, ceilingShadows, mobile, children }) {
  const tone = useHouseStore((s) => s.lightTone)
  const night = useLightStore((s) => s.night)
  const off = useLightStore((s) => s.off)
  const sunOn = useLightStore((s) => s.time !== null)
  useEffect(() => {
    useLightStore.getState().openScope(scope)
  }, [scope])
  useEffect(() => () => useLightStore.getState().setNight(false), []) // (the Night view lasts until the 3D view is left)

  const lamp = lampColor(tone)
  const value = useMemo(() => ({ night, off: new Set(off), lamp, ceilingShadows: ceilingShadows && sunOn && !night }), [night, off, lamp, ceilingShadows, sunOn])
  const cap = mobile ? MAX_LAMPS.phone : MAX_LAMPS.laptop
  const lamps = useMemo(() => (night ? pickLamps(rooms, off, cap, level) : []), [night, rooms, off, cap, level])

  return (
    <RoomLightContext.Provider value={value}>
      {night && <Lamps lamps={lamps} cap={cap} color={lamp} gapRef={gapRef} />}
      {children}
    </RoomLightContext.Provider>
  )
}

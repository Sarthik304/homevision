import { useContext, useLayoutEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { DOOR_LEAF_HEIGHT, DOOR_LEAF_THICKNESS } from '../../utils/doorLeaf'
import { leafAngle, leafSink, swingToward } from '../../utils/doorSwing'
import { DoorStates, WalkerPresence } from './walkerPresence'

// The door itself, hinged at `position` (its own frame runs along the wall): standing open, square to the wall
// and into the room, as the 3D view shows every door. While someone walks through the house it is shut until they
// open it (E, or the button on a touch screen — see FirstPersonControls and WalkOverlay) and stays as they leave it,
// open or shut, until they use it again.
//   doorId — which door it is, for the doors opened so far in the walk
//   reach — the leaf's own length (the doorway less a gap at the hinge, and less any distance the hinge is moved in
//   from the doorway's end, see leafPlacement)
//   height — how tall the leaf stands (a lowered wall, in the dollhouse view, has a lower door)
//   hingeEnd — hinged at the far end of the doorway instead of the near one, so the leaf shuts back towards the near end
export default function DoorLeaf({ doorId, position, reach, height = DOOR_LEAF_HEIGHT, insideSign, hingeEnd = false, color, onClick }) {
  const along = hingeEnd ? -1 : 1 // which way along the wall the shut leaf runs from its hinge
  const presence = useContext(WalkerPresence)
  const doors = useContext(DoorStates)
  const leaf = useRef(null)
  const state = useRef({ open: 1, wasWalking: false, shown: '' })
  const openedByWalker = useRef(false) // whether the walker has opened this door
  openedByWalker.current = Boolean(doors?.open.has(doorId))

  const show = (open) => {
    const s = state.current
    const key = `${open}|${insideSign}|${along}` // (a door turned round, or set to open the other way, is drawn again)
    if (!leaf.current || s.shown === key) return
    s.shown = key
    leaf.current.rotation.y = along * leafAngle(open, insideSign)
    leaf.current.position.z = leafSink(open, insideSign)
  }
  useLayoutEffect(() => show(state.current.open)) // eslint-disable-line react-hooks/exhaustive-deps

  useFrame((_, dt) => {
    const s = state.current
    const walking = Boolean(presence?.current?.active)
    // in the orbit view every door stands open; while walking, only the ones that have been opened
    const target = walking ? (openedByWalker.current ? 1 : 0) : 1
    // as a walk starts or ends the door goes straight to where it should be, instead of visibly swinging shut or open
    s.open = walking !== s.wasWalking ? target : swingToward(s.open, target, Math.min(dt, 0.1))
    s.wasWalking = walking
    show(s.open)
  })

  return (
    <group position={position}>
      <group ref={leaf} name="door-leaf">
        <mesh position={[(along * reach) / 2, height / 2, 0]} castShadow receiveShadow onClick={onClick}>
          <boxGeometry args={[reach, height, DOOR_LEAF_THICKNESS]} />
          <meshStandardMaterial color={color} />
        </mesh>
      </group>
    </group>
  )
}

import { useContext, useLayoutEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Vector3 } from 'three'
import { DOOR_LEAF_HEIGHT, DOOR_LEAF_THICKNESS } from '../../utils/doorLeaf'
import { doorWantsOpen, leafAngle, leafSink, swingToward } from '../../utils/doorSwing'
import { WalkerPresence } from './walkerPresence'

const SAME_FLOOR = 1.5 // metres: a door more than this above or below your feet is on another floor and stays as it is

// The door itself, hinged at `position` (its own frame runs along the wall): standing open, square to the wall
// and into the room, as the 3D view shows every door. While someone walks through the house it is shut until
// they come near, opens as they approach and shuts again behind them.
//   width — the doorway's width; reach — the leaf's own length (the doorway less a gap at the hinge, and less any
//   distance the hinge is moved in from the doorway's end, see leafPlacement)
//   hingeEnd — hinged at the far end of the doorway instead of the near one, so the leaf shuts back towards the near end
export default function DoorLeaf({ position, width, reach, insideSign, hingeEnd = false, color, onClick }) {
  const along = hingeEnd ? -1 : 1 // which way along the wall the shut leaf runs from its hinge
  const presence = useContext(WalkerPresence)
  const leaf = useRef(null)
  const doorway = useRef(null) // the middle of the doorway, which stays put while the leaf swings
  const state = useRef({ open: 1, wasWalking: false, wantsOpen: true, shown: '' })
  const spot = useRef(new Vector3())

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
    const walker = presence?.current
    const walking = Boolean(walker?.active)
    let target = 1
    if (walking && doorway.current) {
      doorway.current.getWorldPosition(spot.current)
      const near = Math.abs(spot.current.y - walker.y) < SAME_FLOOR && doorWantsOpen(s.wantsOpen, Math.hypot(spot.current.x - walker.x, spot.current.z - walker.z), width)
      s.wantsOpen = near
      target = near ? 1 : 0
    }
    // as a walk starts or ends the door goes straight to where it should be, instead of visibly swinging shut or open
    s.open = walking !== s.wasWalking ? target : swingToward(s.open, target, Math.min(dt, 0.1))
    s.wasWalking = walking
    show(s.open)
  })

  return (
    <group position={position}>
      <group ref={doorway} position={[along * (width / 2 - (width - reach)), 0, 0]} />
      <group ref={leaf} name="door-leaf">
        <mesh position={[(along * reach) / 2, DOOR_LEAF_HEIGHT / 2, 0]} castShadow receiveShadow onClick={onClick}>
          <boxGeometry args={[reach, DOOR_LEAF_HEIGHT, DOOR_LEAF_THICKNESS]} />
          <meshStandardMaterial color={color} />
        </mesh>
      </group>
    </group>
  )
}

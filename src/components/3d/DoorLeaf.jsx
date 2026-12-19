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
//   width — the doorway's width; reach — the leaf's own length (the doorway less a gap at the hinge)
export default function DoorLeaf({ position, width, reach, insideSign, color, onClick }) {
  const presence = useContext(WalkerPresence)
  const leaf = useRef(null)
  const doorway = useRef(null) // the middle of the doorway, which stays put while the leaf swings
  const state = useRef({ open: 1, wasWalking: false, wantsOpen: true, shown: -1 })
  const spot = useRef(new Vector3())

  const show = (open) => {
    const s = state.current
    if (!leaf.current || s.shown === open) return
    s.shown = open
    leaf.current.rotation.y = leafAngle(open, insideSign)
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
      <group ref={doorway} position={[width / 2 - (width - reach), 0, 0]} />
      <group ref={leaf} name="door-leaf">
        <mesh position={[reach / 2, DOOR_LEAF_HEIGHT / 2, 0]} castShadow receiveShadow onClick={onClick}>
          <boxGeometry args={[reach, DOOR_LEAF_HEIGHT, DOOR_LEAF_THICKNESS]} />
          <meshStandardMaterial color={color} />
        </mesh>
      </group>
    </group>
  )
}

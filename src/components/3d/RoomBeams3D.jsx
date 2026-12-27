import { beamLength, beamSpan, beamWidth } from '../../utils/structure'

// A room's beams in 3D: plain concrete bars hanging from the ceiling (the top of the full walls) by their depth, along the line between their two
// ends. They are part of the model, so they are in the saved 3D picture, and the Walls slider (the dollhouse cut) takes the top off them like any
// wall: one wholly above the cut is gone. They are overhead, so nothing walks into them. A click on one picks its room, as a click on the floor does.
const BEAM_COLOUR = '#aaa59b'

export default function RoomBeams3D({ room, cut = null, onClick }) {
  return (room.beams ?? []).map((beam) => {
    const span = beamSpan(beam, cut)
    if (!span) return null
    const middleX = (beam.x1 + beam.x2) / 2 - room.width / 2
    const middleZ = (beam.y1 + beam.y2) / 2 - room.height / 2
    const turn = -Math.atan2(beam.y2 - beam.y1, beam.x2 - beam.x1) // (about the upright axis: the plan's y is the 3D view's z)
    return (
      <mesh
        key={beam.id}
        name="beam"
        position={[middleX, (span.bottom + span.top) / 2, middleZ]}
        rotation={[0, turn, 0]}
        castShadow
        receiveShadow
        onClick={(e) => {
          e.stopPropagation()
          onClick?.(room.id)
        }}
      >
        <boxGeometry args={[beamLength(beam), span.top - span.bottom, beamWidth(beam)]} />
        <meshStandardMaterial color={BEAM_COLOUR} />
      </mesh>
    )
  })
}

import { wallTopFor } from '../../utils/cutaway'
import { columnSize, isRoundColumn } from '../../utils/structure'

// A room's columns in 3D: posts of plain concrete grey, as tall as the walls are (so they are cut down with them in the dollhouse cut, and follow the
// Walls slider). They are part of the model, so they are in the saved 3D picture; a click on one picks its room, as a click on the floor does.
const COLUMN_COLOUR = '#b9b4aa'
const SIDES = 28 // the sides of a round column

export default function RoomColumns3D({ room, cut = null, onClick }) {
  const top = wallTopFor(cut)
  return (room.columns ?? []).map((column) => {
    const size = columnSize(column)
    return (
      <mesh
        key={column.id}
        name="column"
        position={[column.x - room.width / 2, top / 2, column.y - room.height / 2]}
        castShadow
        receiveShadow
        onClick={(e) => {
          e.stopPropagation()
          onClick?.(room.id)
        }}
      >
        {isRoundColumn(column) ? <cylinderGeometry args={[size / 2, size / 2, top, SIDES]} /> : <boxGeometry args={[size, top, size]} />}
        <meshStandardMaterial color={COLUMN_COLOUR} />
      </mesh>
    )
  })
}

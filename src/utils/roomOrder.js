// The order Tab walks through the rooms of a floor: the way a page is read, top row first and left to right along it. Rooms whose
// tops are within a metre of each other count as one row, so a pair that is a few centimetres out of line still goes left to right.
// Framework-free for unit testing.
const ROW = 1

export function readingOrder(rooms) {
  const byTop = [...rooms].sort((a, b) => a.y - b.y || a.x - b.x)
  const rows = []
  byTop.forEach((room) => {
    const row = rows[rows.length - 1]
    if (row && room.y - row[0].y <= ROW) row.push(room)
    else rows.push([room])
  })
  return rows.flatMap((row) => row.sort((a, b) => a.x - b.x))
}

// the room after (or before, going backwards) the one selected, or null when there is none that way: past the last room, back
// from the first, or no rooms at all. With nothing selected, the first room (the last, going backwards).
export function neighbourRoom(rooms, currentId, backwards = false) {
  const order = readingOrder(rooms)
  if (order.length === 0) return null
  const at = order.findIndex((room) => room.id === currentId)
  if (at < 0) return backwards ? order[order.length - 1] : order[0]
  return order[at + (backwards ? -1 : 1)] ?? null
}

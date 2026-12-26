import { useEffect, useState } from 'react'
import { levelAtHeight } from '../utils/walkLevels'
import { roomAt } from '../utils/walkPlaces'

export const PLACE_CHECK_MS = 250 // the room you are in is looked up this often (a few times a second is plenty, and costs nothing)

// Which floor and room the walker is in: { level, roomId } (roomId is null outside the house). It is looked up a few times a
// second from where the walk says you are (`presenceRef`, in world coordinates, which `offset` shifts back into the plan's),
// and only changes when you go into another room, so reading it does not slow the walk. Starts from where the walk starts.
export default function useWalkPlace({ presenceRef, rooms, offset, levelsTotal, start }) {
  const [place, setPlace] = useState(() => ({ level: start.level ?? 0, roomId: roomAt(rooms, start.level ?? 0, start.x, start.z)?.id ?? null }))
  const [offsetX, offsetZ] = offset

  useEffect(() => {
    const read = () => {
      const you = presenceRef.current
      if (!you.active) return
      const level = levelAtHeight(you.y, levelsTotal)
      const roomId = roomAt(rooms, level, you.x - offsetX, you.z - offsetZ)?.id ?? null
      setPlace((was) => (was.level === level && was.roomId === roomId ? was : { level, roomId }))
    }
    read()
    const timer = setInterval(read, PLACE_CHECK_MS)
    return () => clearInterval(timer)
  }, [presenceRef, rooms, offsetX, offsetZ, levelsTotal])

  return place
}

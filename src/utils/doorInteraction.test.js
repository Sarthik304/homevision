import { describe, expect, it } from 'vitest'
import { DOOR_REACH, pickDoor } from './doorInteraction'

const spot = (id, x, z, extra = {}) => ({ id, x, z, width: 0.9, level: 0, y: 0, ...extra })
const walker = (x, z, yaw = 0, ground = 0) => ({ x, z, yaw, ground })
// yaw 0 faces -z; a quarter turn to the left (yaw = PI / 2) faces -x, to the right (-PI / 2) faces +x

describe('pickDoor', () => {
  it('picks the doorway you are facing and are near', () => {
    expect(pickDoor([spot('a', 5, 3)], walker(5, 4.5))?.id).toBe('a') // 1.5 m ahead
  })

  it('has nothing when you are too far from every doorway', () => {
    expect(pickDoor([spot('a', 5, 3)], walker(5, 3 + 0.45 + DOOR_REACH + 0.2))).toBeNull()
    expect(pickDoor([], walker(0, 0))).toBeNull()
  })

  it('reaches a little further for a wider doorway', () => {
    const farAway = walker(5, 3 + 0.45 + DOOR_REACH + 0.1)
    expect(pickDoor([spot('narrow', 5, 3)], farAway)).toBeNull()
    expect(pickDoor([spot('wide', 5, 3, { width: 1.5 })], farAway)?.id).toBe('wide')
  })

  it('needs you to be facing it, not away from it or beside it', () => {
    const doors = [spot('a', 5, 3)]
    expect(pickDoor(doors, walker(5, 4.2, Math.PI))).toBeNull() // facing away (+z)
    expect(pickDoor(doors, walker(5, 4.2, Math.PI / 2))).toBeNull() // facing -x, the door is to the right
    expect(pickDoor(doors, walker(5, 4.2, 0.4))?.id).toBe('a') // a little off centre is fine
  })

  it('counts a doorway you are right at whichever way you face', () => {
    expect(pickDoor([spot('a', 5, 3)], walker(5, 3.4, Math.PI))?.id).toBe('a')
  })

  it('takes the nearest of two you are facing', () => {
    const doors = [spot('far', 5, 1.8), spot('near', 5.3, 3)]
    expect(pickDoor(doors, walker(5, 4.0))?.id).toBe('near')
  })

  it('ignores a door on another floor, and takes one on the floor you are climbing to', () => {
    const upstairs = spot('up', 5, 3, { level: 1, y: 3.2 })
    expect(pickDoor([upstairs], walker(5, 4.2, 0, 0))).toBeNull()
    expect(pickDoor([upstairs], walker(5, 4.2, 0, 3.2))?.id).toBe('up')
  })
})

import { describe, expect, it, vi } from 'vitest'
import { pickWalkTarget } from './walkTapTarget'

const thing = (extra = {}, parent = null) => ({ parent, visible: true, userData: {}, ...extra })
const hit = (object, distance) => ({ object, distance, point: { x: 0, y: 0, z: -distance } })

describe('pickWalkTarget', () => {
  it('is the nearest thing the ray met, when it can be edited (found on the object or any group above it)', () => {
    const act = vi.fn()
    const wall = thing({ userData: { walkTap: act } })
    const doorOfWall = thing({}, wall) // (a door, a window or a picture is part of its wall's group)
    expect(pickWalkTarget([hit(wall, 3)])?.act).toBe(act)
    expect(pickWalkTarget([hit(doorOfWall, 3)])?.act).toBe(act)
    expect(pickWalkTarget([hit(doorOfWall, 3)])?.hit.distance).toBe(3)
  })

  it('does not reach through what is in the way: a ceiling, a stair or a lamp nearer than the wall means nothing is edited', () => {
    const wall = thing({ userData: { walkTap: vi.fn() } })
    const ceiling = thing()
    expect(pickWalkTarget([hit(wall, 5), hit(ceiling, 2)])).toBeNull()
  })

  it('takes the nearest even when the hits are not in order, and ignores what is hidden (a hidden object is still hit by a ray)', () => {
    const far = thing({ userData: { walkTap: vi.fn() } })
    const near = thing({ userData: { walkTap: vi.fn() } })
    const hiddenGroup = thing({ visible: false })
    const insideHidden = thing({ userData: { walkTap: vi.fn() } }, hiddenGroup)
    expect(pickWalkTarget([hit(far, 6), hit(near, 2)])?.act).toBe(near.userData.walkTap)
    expect(pickWalkTarget([hit(insideHidden, 1), hit(far, 6)])?.act).toBe(far.userData.walkTap)
  })

  it('is null when the ray met nothing', () => {
    expect(pickWalkTarget([])).toBeNull()
    expect(pickWalkTarget(undefined)).toBeNull()
  })
})

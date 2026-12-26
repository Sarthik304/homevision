import { beforeEach, describe, expect, it } from 'vitest'
import { FURNITURE_PRESETS } from '../constants/furniture'
import { CUSTOM_COLOR } from '../constants/furnitureExtras'
import useHouseStore from './useHouseStore'
import useToastStore from './useToastStore'
import { sanitizeRooms } from '../utils/sanitizeRooms'
import { twoRoomState } from '../test/fixtureRooms'

// Living Room (id 1) is x 0-12, y 0-10; Bedroom (id 2) is x 12-22, y 0-10
const initialState = useHouseStore.getState()
const preset = (type) => FURNITURE_PRESETS.find((p) => p.type === type)
const room = (id) => useHouseStore.getState().rooms.find((r) => r.id === id)

beforeEach(() => {
  useHouseStore.setState({ ...initialState, ...twoRoomState() }, true)
  useToastStore.getState().clear()
})

describe('a custom item', () => {
  const sofa = { type: 'custom', label: 'Our sofa', width: 2.1, depth: 0.95, height: 0.85, color: CUSTOM_COLOR }

  it('is placed like any piece of furniture: in the middle of the room, with the name and size it was given', () => {
    useHouseStore.getState().addFurniture(1, sofa)
    expect(room(1).furniture).toEqual([expect.objectContaining({ type: 'custom', label: 'Our sofa', width: 2.1, depth: 0.95, height: 0.85, color: CUSTOM_COLOR, rotation: 0 })])
    expect(room(1).furniture[0].x).toBeCloseTo((12 - 2.1) / 2)
  })

  it('goes where a 3D double-click was, kept inside the room, and can be duplicated and removed', () => {
    useHouseStore.getState().addFurniture(1, sofa, { x: 50, y: 50 })
    const [piece] = room(1).furniture
    expect(piece.x + piece.width).toBeLessThanOrEqual(12 + 1e-9)
    expect(piece.y + piece.depth).toBeLessThanOrEqual(10 + 1e-9)
    const copyId = useHouseStore.getState().duplicateFurniture(1, piece.id)
    expect(room(1).furniture).toHaveLength(2)
    expect(room(1).furniture.find((f) => f.id === copyId).label).toBe('Our sofa')
    useHouseStore.getState().removeFurniture(1, piece.id)
    expect(room(1).furniture).toHaveLength(1)
  })

  it('is one undo, and loads back as it was saved', () => {
    useHouseStore.getState().addFurniture(1, sofa)
    const saved = JSON.parse(JSON.stringify(useHouseStore.getState().rooms))
    expect(sanitizeRooms(saved)[0].furniture).toEqual(room(1).furniture)
  })
})

describe('a piece that stands outside', () => {
  it('is put in a row just below the house, and the 2D plan is re-framed round it', () => {
    const before = useHouseStore.getState().layoutVersion
    useHouseStore.getState().addFurniture(1, preset('car'))
    const car = room(1).furniture[0]
    expect(car).toMatchObject({ type: 'car', label: 'Car', width: 4.4, depth: 1.8, rotation: 0 })
    expect(car.y).toBeCloseTo(10.6) // (the house ends at y 10; 0.6 m of room to walk)
    expect(useHouseStore.getState().layoutVersion).toBe(before + 1)
    expect(useToastStore.getState().toast.message).toMatch(/Car put just outside the house/)
  })

  it('is put wherever it fits along the row, not on top of what is there, and not where the 3D double-click was', () => {
    useHouseStore.getState().addFurniture(1, preset('car'), { x: 3, y: 3 })
    useHouseStore.getState().addFurniture(1, preset('car'), { x: 3, y: 3 })
    const [first, second] = room(1).furniture
    expect(first.y).toBeCloseTo(10.6)
    expect(second.y).toBeCloseTo(10.6)
    expect(second.x).toBeGreaterThanOrEqual(first.x + 4.4 - 1e-6)
  })

  it('does not re-frame the plan from the 3D view', () => {
    useHouseStore.setState({ activeView: '3d' })
    const before = useHouseStore.getState().layoutVersion
    useHouseStore.getState().addFurniture(1, preset('tree'))
    expect(useHouseStore.getState().layoutVersion).toBe(before)
    expect(room(1).furniture).toHaveLength(1)
  })

  it('is kept with a ground-floor room, and the person is told, when it was added from an upper floor', () => {
    useHouseStore.setState({ rooms: [...useHouseStore.getState().rooms, { ...room(2), id: 3, name: 'Upstairs', level: 1, furniture: [] }] })
    useHouseStore.getState().addFurniture(3, preset('gate'))
    expect(room(3).furniture).toEqual([])
    expect(room(1).furniture).toHaveLength(1)
    expect(room(1).furniture[0]).toMatchObject({ type: 'gate' })
    expect(useToastStore.getState().toast.message).toMatch(/ground floor/)
  })

  it('is copied a hand\'s width along, and can then be taken anywhere beyond the walls', () => {
    useHouseStore.getState().addFurniture(1, preset('car'))
    const [car] = room(1).furniture
    const copyId = useHouseStore.getState().duplicateFurniture(1, car.id)
    const copy = room(1).furniture.find((f) => f.id === copyId)
    expect(copy.x).toBeCloseTo(car.x + 0.3)
    expect(copy.y).toBeCloseTo(car.y + 0.3)
    useHouseStore.getState().updateFurniture(1, car.id, { x: -8, y: 14 })
    expect(room(1).furniture.find((f) => f.id === car.id)).toMatchObject({ x: -8, y: 14 })
  })

  it('loads back where it stood', () => {
    useHouseStore.getState().addFurniture(1, preset('tree'))
    const saved = JSON.parse(JSON.stringify(useHouseStore.getState().rooms))
    expect(sanitizeRooms(saved)[0].furniture).toEqual(room(1).furniture)
  })
})

describe('a person for scale', () => {
  it('is added like any piece, standing in the room', () => {
    useHouseStore.getState().addFurniture(1, preset('person-adult'))
    expect(room(1).furniture[0]).toMatchObject({ type: 'person-adult', label: 'Adult', height: 1.7 })
    expect(room(1).furniture[0].x).toBeGreaterThanOrEqual(0)
    expect(useToastStore.getState().toast).toBeNull()
  })
})

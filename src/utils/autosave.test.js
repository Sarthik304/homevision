// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearAutosave, readAutosave, writeAutosave } from './autosave'
import { twoRoomState } from '../test/fixtureRooms'

afterEach(() => {
  localStorage.clear()
  vi.restoreAllMocks()
})

const house = () => ({ ...twoRoomState(), darkMode: true })

describe('autosave', () => {
  it('has nothing the first time', () => {
    expect(readAutosave()).toBeNull()
  })

  it('brings back what was written: rooms, unit and dark mode', () => {
    const { rooms, unit, darkMode } = house()
    expect(writeAutosave({ rooms, unit, darkMode })).toBe(true)

    const restored = readAutosave()
    expect(restored.rooms).toEqual(rooms)
    expect(restored.unit).toBe('m')
    expect(restored.darkMode).toBe(true)
  })

  it('brings back the colour of the light, and uses neutral for an old save or an unknown one', () => {
    writeAutosave({ ...house(), lightTone: 'warm' })
    expect(readAutosave().lightTone).toBe('warm')

    localStorage.setItem('homevision:autosave', JSON.stringify({ rooms: [] })) // saved before the light colours existed
    expect(readAutosave().lightTone).toBe('neutral')
    localStorage.setItem('homevision:autosave', JSON.stringify({ rooms: [], lightTone: 'green' }))
    expect(readAutosave().lightTone).toBe('neutral')
  })

  it('brings back whether room names are showing, which is on for an old save', () => {
    writeAutosave({ ...house(), roomLabels: false })
    expect(readAutosave().roomLabels).toBe(false)
    writeAutosave({ ...house(), roomLabels: true })
    expect(readAutosave().roomLabels).toBe(true)

    localStorage.setItem('homevision:autosave', JSON.stringify({ rooms: [] })) // saved before the labels existed
    expect(readAutosave().roomLabels).toBe(true)
  })

  it('brings back whether the dimension lines are showing, which is off for an old save', () => {
    writeAutosave({ ...house(), dimensionLines: true })
    expect(readAutosave().dimensionLines).toBe(true)
    writeAutosave({ ...house(), dimensionLines: false })
    expect(readAutosave().dimensionLines).toBe(false)

    localStorage.setItem('homevision:autosave', JSON.stringify({ rooms: [] })) // saved before the dimension lines existed
    expect(readAutosave().dimensionLines).toBe(false)
  })

  it('can be cleared', () => {
    writeAutosave(house())
    clearAutosave()
    expect(readAutosave()).toBeNull()
  })

  it('ignores a saved copy that is not valid JSON, or not a house', () => {
    localStorage.setItem('homevision:autosave', '{oops')
    expect(readAutosave()).toBeNull()
    localStorage.setItem('homevision:autosave', JSON.stringify({ rooms: 'nope' }))
    expect(readAutosave()).toBeNull()
  })

  it('repairs damaged rooms the same way a loaded design is repaired', () => {
    localStorage.setItem('homevision:autosave', JSON.stringify({ rooms: [{ id: 1, name: 'Bare', x: 0, y: 0, width: 'wide', height: 3 }] }))
    const [room] = readAutosave().rooms
    expect(room.width).toBe(4)
    expect(room.doors).toEqual([])
  })

  it('ignores a unit it does not know', () => {
    localStorage.setItem('homevision:autosave', JSON.stringify({ rooms: [], unit: 'cubits' }))
    expect(readAutosave().unit).toBeUndefined()
  })

  it('keeps an empty house empty rather than bringing the sample back', () => {
    writeAutosave({ rooms: [], unit: 'ft', darkMode: false })
    expect(readAutosave().rooms).toEqual([])
  })

  it('carries on quietly when storage is full or blocked', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota')
    })
    expect(writeAutosave(house())).toBe(false)
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(readAutosave()).toBeNull()
  })

  it('brings back which way north points, and nothing for an old save or a nonsense one', () => {
    writeAutosave({ ...house(), north: 40 })
    expect(readAutosave().north).toBe(40)
    writeAutosave({ ...house(), north: 0 })
    expect(readAutosave().north).toBe(0)
    writeAutosave(house())
    expect(readAutosave().north).toBeNull()
    const saved = JSON.parse(localStorage.getItem('homevision:autosave'))
    localStorage.setItem('homevision:autosave', JSON.stringify({ ...saved, north: 'up' }))
    expect(readAutosave().north).toBeNull()
  })

  it('brings back the plot, and no plot for an old save or a nonsense one', () => {
    writeAutosave({ ...house(), plot: { x: -1, y: 2, width: 9.144, height: 12.192 } })
    expect(readAutosave().plot).toEqual({ x: -1, y: 2, width: 9.144, height: 12.192 })
    writeAutosave(house())
    expect(readAutosave().plot).toBeNull()
    const saved = JSON.parse(localStorage.getItem('homevision:autosave'))
    ;['plot', 7, [], { x: 0, y: 0, width: 0, height: 4 }, { x: 0, y: 0 }].forEach((nonsense) => {
      localStorage.setItem('homevision:autosave', JSON.stringify({ ...saved, plot: nonsense }))
      expect(readAutosave().plot).toBeNull()
    })
  })

  it('brings back how far the walls are lowered in 3D, and full walls for an old save or a nonsense one', () => {
    writeAutosave({ ...house(), cutHeight: 1.2 })
    expect(readAutosave().cutHeight).toBe(1.2)
    writeAutosave(house())
    expect(readAutosave().cutHeight).toBeNull()
    const saved = JSON.parse(localStorage.getItem('homevision:autosave'))
    localStorage.setItem('homevision:autosave', JSON.stringify({ ...saved, cutHeight: 'low' }))
    expect(readAutosave().cutHeight).toBeNull()
    localStorage.setItem('homevision:autosave', JSON.stringify({ ...saved, cutHeight: 9 }))
    expect(readAutosave().cutHeight).toBeNull()
  })

  it('brings back the brief for the architect, and none for an old save or a nonsense one', () => {
    const brief = { adults: 2, mustHave: 'A pooja room' }
    writeAutosave({ ...house(), brief })
    expect(readAutosave().brief).toEqual(brief)
    writeAutosave(house())
    expect(readAutosave().brief).toBeNull()
    const saved = JSON.parse(localStorage.getItem('homevision:autosave'))
    localStorage.setItem('homevision:autosave', JSON.stringify({ ...saved, brief: 'a pooja room' }))
    expect(readAutosave().brief).toBeNull()
    localStorage.setItem('homevision:autosave', JSON.stringify({ ...saved, brief: { adults: 'two', mustHave: 'x'.repeat(9000), nonsense: 1 } }))
    expect(readAutosave().brief).toEqual({ mustHave: 'x'.repeat(500) })
  })
})

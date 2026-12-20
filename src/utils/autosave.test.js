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
})

// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { planFileText, readPlanFile } from './planFile'
import { clearAutosave, readAutosave, writeAutosave } from './autosave'
import { sanitizeRooms } from './sanitizeRooms'

const PIXEL = 'data:image/png;base64,iVBORw0KGgo='
const paper = (extra) => ({ src: PIXEL, mode: 'fill', size: 0.6, ...extra })
const rooms = () =>
  sanitizeRooms([
    {
      id: 'r1', name: 'Hall', x: 0, y: 0, width: 5, height: 4,
      wallPapers: { 'top:inside': paper(), 'right:outside': paper({ mode: 'tile', size: 1 }) },
      interiorWalls: [{ id: 'w', x1: 1, y1: 1, x2: 3, y2: 1, thickness: 0.1, papers: { back: paper() } }],
    },
  ])

afterEach(() => {
  localStorage.clear()
  clearAutosave()
})

describe('wallpapers in a plan file and in the autosave', () => {
  it('go into the file with the plan, and the file says what they are', () => {
    const text = planFileText({ name: 'Papered', rooms: rooms(), unit: 'm' })
    expect(JSON.parse(text).rooms[0].wallPapers['top:inside']).toEqual(paper())
    expect(JSON.parse(text).scale).toContain('wallPapers')
  })

  it('come back from the file as they were', () => {
    const opened = readPlanFile(planFileText({ name: 'Papered', rooms: rooms(), unit: 'm' }))
    expect(opened.rooms).toEqual(rooms())
  })

  it('come back from a file that has been changed by hand with only the good ones kept', () => {
    const data = JSON.parse(planFileText({ name: 'Edited', rooms: rooms(), unit: 'm' }))
    data.rooms[0].wallPapers['top:inside'].src = 'https://example.com/x.png'
    data.rooms[0].wallPapers['top:outside'] = { src: PIXEL, mode: 'bad', size: 'huge' }
    const opened = readPlanFile(JSON.stringify(data))
    expect(opened.rooms[0].wallPapers).toEqual({ 'top:outside': paper(), 'right:outside': paper({ mode: 'tile', size: 1 }) })
  })

  it('are kept by the autosave, so a reload brings them back', () => {
    writeAutosave({ rooms: rooms(), unit: 'm', darkMode: false })
    expect(readAutosave().rooms).toEqual(rooms())
  })
})

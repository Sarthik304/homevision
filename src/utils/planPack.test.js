// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { gatherPictures, openChecklist, openPlanPack, openQuantities, whyNotOpened } from './planPack'
import { registerFloorPictures, registerHousePicture } from './planPictures'
import useDesignsStore from '../store/useDesignsStore'
import useHouseStore from '../store/useHouseStore'
import { INITIAL_ROOMS } from '../constants/initialLayout'
import { writeChecks } from './measureList'

const FLOOR = (level) => `data:image/png;base64,FLOOR${level}`
const HOUSE = 'data:image/png;base64,HOUSE'
const UPSTAIRS = { ...INITIAL_ROOMS[0], id: 'up-1', name: 'Upstairs bedroom', level: 1 }

function fakeSheet() {
  return { document: { open: vi.fn(), write: vi.fn(), close: vi.fn() }, addEventListener: vi.fn(), print: vi.fn(), close: vi.fn() }
}
const written = (sheet) => sheet.document.write.mock.calls.map(([text]) => text)

// the two views, as they come and go: the 2D editor registers its pictures while the view is 2D, the 3D view its picture while it is 3D
let unregisters = []
function showViews({ floors = (level) => FLOOR(level), house = () => HOUSE, both = true } = {}) {
  // (`both`: each view is up whichever is on screen, so nothing has to be switched and waited for; without it only the one on screen is)
  const sync = () => {
    unregisters.forEach((off) => off())
    unregisters = []
    const view = useHouseStore.getState().activeView
    if (view === '2d' || both) {
      unregisters.push(registerFloorPictures(async (level) => {
        useHouseStore.getState().setActiveLevel(level) // (what the editor does to bring a floor up)
        return floors(level)
      }))
    }
    if (view === '3d' || both) unregisters.push(registerHousePicture(house))
  }
  sync()
  return useHouseStore.subscribe(sync)
}

let stopViews
beforeEach(() => {
  localStorage.clear()
  useHouseStore.setState({ rooms: [...INITIAL_ROOMS, UPSTAIRS], unit: 'ft', north: 40, brief: { adults: 2, mustHave: 'Parking' }, activeView: '2d', activeLevel: 1, walking: false, selectedRoomId: 'up-1', selectedRoomIds: ['up-1'] })
  useDesignsStore.setState({ activeDesignId: null, activeDesignName: 'Our flat', sharedDesign: null, designs: [] })
})
afterEach(() => {
  stopViews?.()
  stopViews = null
  unregisters.forEach((off) => off())
  unregisters = []
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('gatherPictures', () => {
  it('takes a picture of each floor from the 2D plan, and of the house from the 3D view, then puts the view back as it was', async () => {
    stopViews = showViews({ both: false }) // (so the 3D view has to be brought up, and the 2D plan put back)
    const found = await gatherPictures(useHouseStore.getState().rooms)
    expect(found.floors).toEqual([{ level: 0, imageUrl: FLOOR(0) }, { level: 1, imageUrl: FLOOR(1) }])
    expect(found.house).toBe(HOUSE)
    const state = useHouseStore.getState()
    expect(state.activeView).toBe('2d')
    expect(state.activeLevel).toBe(1)
    expect(state.selectedRoomId).toBe('up-1')
    expect(state.selectedRoomIds).toEqual(['up-1'])
  })

  it('does the same from the 3D view, and ends back in 3D', async () => {
    useHouseStore.setState({ activeView: '3d' })
    stopViews = showViews({ both: false })
    const found = await gatherPictures(useHouseStore.getState().rooms)
    expect(found.floors).toHaveLength(2)
    expect(found.house).toBe(HOUSE)
    expect(useHouseStore.getState().activeView).toBe('3d')
  })

  it('has no handles or highlights in a floor picture: nothing is selected while it is drawn', async () => {
    let selectedWhileDrawn = 'not drawn'
    stopViews = showViews({ floors: (level) => ((selectedWhileDrawn = useHouseStore.getState().selectedRoomId), FLOOR(level)) })
    await gatherPictures(useHouseStore.getState().rooms)
    expect(selectedWhileDrawn).toBeNull()
  })

  it('leaves out a picture that cannot be made, and keeps the others', async () => {
    stopViews = showViews({ floors: (level) => (level === 0 ? Promise.reject(new Error('no canvas')) : FLOOR(level)), house: () => { throw new Error('no gl') } })
    const found = await gatherPictures(useHouseStore.getState().rooms)
    expect(found.floors).toEqual([{ level: 1, imageUrl: FLOOR(1) }])
    expect(found.house).toBeNull()
    expect(useHouseStore.getState().activeView).toBe('2d')
  })

  it('gives up on a view that never comes up, and still puts the view back', async () => {
    vi.useFakeTimers()
    stopViews = showViews()
    unregisters.forEach((off) => off())
    unregisters = []
    stopViews() // (nothing registers any more: neither view comes up)
    stopViews = null
    const pending = gatherPictures(useHouseStore.getState().rooms)
    await vi.advanceTimersByTimeAsync(40000)
    expect(await pending).toEqual({ floors: [], house: null })
    expect(useHouseStore.getState().activeView).toBe('2d')
  })
})

describe('openPlanPack', () => {
  it('opens a window, says it is busy, then fills it with the pack: the brief, the pictures, the note, and asks to print', async () => {
    stopViews = showViews()
    const sheet = fakeSheet()
    vi.spyOn(window, 'open').mockReturnValue(sheet)
    expect(await openPlanPack()).toEqual({ ok: true })
    expect(window.open).toHaveBeenCalledWith('', '_blank')
    const [waiting, pack] = written(sheet)
    expect(waiting).toMatch(/Making your plan pack/)
    expect(pack).toContain('<title>Our flat — plan pack</title>')
    expect(pack).toContain(FLOOR(0))
    expect(pack).toContain(FLOOR(1))
    expect(pack).toContain(HOUSE)
    expect(pack).toMatch(/2 adults/)
    expect(pack).toMatch(/Parking/)
    expect(pack).toMatch(/not a construction drawing/)
    expect(sheet.addEventListener).toHaveBeenCalledWith('load', expect.any(Function))
  })

  it('prints once the page has loaded, and its buttons work', async () => {
    stopViews = showViews()
    const sheet = fakeSheet()
    const buttons = { 'pack-print': { addEventListener: vi.fn() }, 'pack-close': { addEventListener: vi.fn() } }
    sheet.document.getElementById = (id) => buttons[id]
    vi.spyOn(window, 'open').mockReturnValue(sheet)
    await openPlanPack()
    vi.useFakeTimers({ toFake: ['setTimeout'] })
    sheet.addEventListener.mock.calls[0][1]() // the page has loaded
    buttons['pack-print'].addEventListener.mock.calls[0][1]()
    buttons['pack-close'].addEventListener.mock.calls[0][1]()
    expect(sheet.print).toHaveBeenCalledTimes(1)
    expect(sheet.close).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(500)
    expect(sheet.print).toHaveBeenCalledTimes(2)
  })

  it('carries what was ticked on the checklist, for the design that is open', async () => {
    useDesignsStore.setState({ activeDesignId: 'd9' })
    writeChecks('d9', { 'house:0:width': { done: true, measured: '43 ft 4 in' } })
    writeChecks('plan', { 'house:0:depth': { done: true, measured: 'WRONG DESIGN' } })
    stopViews = showViews()
    const sheet = fakeSheet()
    vi.spyOn(window, 'open').mockReturnValue(sheet)
    await openPlanPack()
    const pack = written(sheet)[1]
    expect(pack).toContain('43 ft 4 in')
    expect(pack).not.toContain('WRONG DESIGN')
  })

  it('says plainly when the browser blocks the window, and does nothing else', async () => {
    stopViews = showViews()
    const floors = vi.fn()
    unregisters.push(registerFloorPictures(floors))
    vi.spyOn(window, 'open').mockReturnValue(null)
    expect(await openPlanPack()).toEqual({ ok: false, reason: 'blocked' })
    expect(floors).not.toHaveBeenCalled()
    expect(whyNotOpened('blocked')).toMatch(/Allow pop-ups for this site/)
  })

  it('does not open a window for an empty plan, or while walking through the house', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(fakeSheet())
    useHouseStore.setState({ rooms: [] })
    expect(await openPlanPack()).toEqual({ ok: false, reason: 'empty' })
    useHouseStore.setState({ rooms: INITIAL_ROOMS, activeView: '3d', walking: true })
    expect(await openPlanPack()).toEqual({ ok: false, reason: 'walking' })
    expect(open).not.toHaveBeenCalled()
  })

  it('still makes the pack, with a plain note where a picture is missing, when the views will not give pictures', async () => {
    stopViews = showViews({ floors: () => null, house: () => null })
    const sheet = fakeSheet()
    vi.spyOn(window, 'open').mockReturnValue(sheet)
    expect(await openPlanPack()).toEqual({ ok: true })
    expect(written(sheet)[1]).toMatch(/couldn&#39;t be added/)
  })

  it('tells the person, in the window itself, when making the pack goes wrong', async () => {
    stopViews = showViews()
    const sheet = fakeSheet()
    sheet.document.write.mockImplementationOnce(() => {}).mockImplementationOnce(() => {
      throw new Error('broken')
    })
    vi.spyOn(window, 'open').mockReturnValue(sheet)
    expect(await openPlanPack()).toEqual({ ok: false, reason: 'failed' })
    expect(written(sheet).at(-1)).toMatch(/Couldn&#39;t make the plan pack/)
  })

  it('names a pack after the shared design when there is no saved one', async () => {
    useDesignsStore.setState({ activeDesignName: null, sharedDesign: { id: null, name: 'Their flat' } })
    stopViews = showViews()
    const sheet = fakeSheet()
    vi.spyOn(window, 'open').mockReturnValue(sheet)
    await openPlanPack()
    expect(written(sheet)[1]).toContain('<title>Their flat — plan pack</title>')
  })
})

describe('openChecklist', () => {
  it('opens the checklist on its own and asks to print it', () => {
    const sheet = fakeSheet()
    vi.spyOn(window, 'open').mockReturnValue(sheet)
    expect(openChecklist()).toEqual({ ok: true })
    expect(written(sheet)[0]).toContain('<title>Our flat — measuring checklist</title>')
    expect(sheet.addEventListener).toHaveBeenCalledWith('load', expect.any(Function))
  })

  it('says when there is nothing to list, or the window is blocked', () => {
    vi.spyOn(window, 'open').mockReturnValue(null)
    expect(openChecklist()).toEqual({ ok: false, reason: 'blocked' })
    useHouseStore.setState({ rooms: [] })
    expect(openChecklist()).toEqual({ ok: false, reason: 'empty' })
  })
})

describe('openQuantities', () => {
  it('opens the shopping list and quantities on their own and asks to print them', () => {
    const sheet = fakeSheet()
    vi.spyOn(window, 'open').mockReturnValue(sheet)
    expect(openQuantities()).toEqual({ ok: true })
    expect(written(sheet)[0]).toContain('<title>Our flat — shopping list and quantities</title>')
    expect(written(sheet)[0]).toContain('class="bill"')
    expect(sheet.addEventListener).toHaveBeenCalledWith('load', expect.any(Function))
  })

  it('says when there is nothing to count, or the window is blocked', () => {
    vi.spyOn(window, 'open').mockReturnValue(null)
    expect(openQuantities()).toEqual({ ok: false, reason: 'blocked' })
    useHouseStore.setState({ rooms: [] })
    expect(openQuantities()).toEqual({ ok: false, reason: 'empty' })
  })
})

describe('whyNotOpened', () => {
  it('has a plain sentence for every reason, and a safe one for any other', () => {
    ;['empty', 'walking', 'blocked', 'failed', 'something else'].forEach((reason) => expect(whyNotOpened(reason).length).toBeGreaterThan(10))
  })
})

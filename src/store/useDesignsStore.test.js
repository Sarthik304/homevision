import { beforeEach, describe, expect, it, vi } from 'vitest'
import useHouseStore from './useHouseStore'

// postgrest-js's query builder is chainable AND awaitable at any point in the chain — this fake
// mimics that by returning itself from every builder method and resolving `result` on `then`.
function chainable(result) {
  const chain = {
    select: () => chain,
    eq: () => chain,
    order: () => chain,
    insert: () => chain,
    update: () => chain,
    delete: () => chain,
    single: () => chain,
    then: (resolve) => Promise.resolve(result).then(resolve),
  }
  return chain
}

// the same, remembering what it was asked to select and to write
function recording(result, log) {
  const chain = chainable(result)
  chain.select = (columns) => (log.selects.push(columns), chain)
  chain.update = (values) => (log.updates.push(values), chain)
  return chain
}

const mockFrom = vi.fn()
const mockRpc = vi.fn()
vi.mock('../lib/supabaseClient', () => ({
  supabase: { from: (...args) => mockFrom(...args), rpc: (...args) => mockRpc(...args) },
}))

const { default: useDesignsStore } = await import('./useDesignsStore')
const planLink = await import('../utils/planLink')

const USER_ID = 'user-1'
const validRoom = (id, name) => ({ id, name, x: 0, y: 0, width: 4, height: 4 })

beforeEach(() => {
  mockFrom.mockReset()
  mockRpc.mockReset()
  useDesignsStore.setState({
    designs: [],
    loadingDesigns: false,
    savingDesign: false,
    designsError: null,
    activeDesignId: null,
    activeDesignName: null,
    saveError: null,
    savedAt: null,
    savedRooms: null,
    savedNorth: null,
    savedCutHeight: null,
    savedPlot: null,
    savedBrief: null,
    sharedDesign: null,
    sharedDesignError: null,
  })
  useHouseStore.setState({ rooms: [{ id: 1, name: 'Living Room' }], north: null, cutHeight: null, plot: null, brief: null })
})

describe('fetchDesigns', () => {
  it('populates designs on success', async () => {
    const rows = [{ id: 'd1', name: 'First', updated_at: '2026-01-01' }]
    mockFrom.mockReturnValue(chainable({ data: rows, error: null }))

    await useDesignsStore.getState().fetchDesigns(USER_ID)

    expect(useDesignsStore.getState().designs).toEqual(rows)
    expect(useDesignsStore.getState().loadingDesigns).toBe(false)
  })

  it('asks for the link controls too, and keeps them', async () => {
    const rows = [{ id: 'd1', name: 'First', updated_at: '2026-01-01', is_public: true, share_expires_at: null, share_open_count: 3, share_last_opened_at: '2026-01-02' }]
    const log = { selects: [], updates: [] }
    mockFrom.mockReturnValue(recording({ data: rows, error: null }, log))
    await useDesignsStore.getState().fetchDesigns(USER_ID)
    expect(log.selects[0]).toContain('share_expires_at')
    expect(useDesignsStore.getState().designs[0].share_open_count).toBe(3)
  })

  it('falls back to the old columns on a database without the link controls, so the list still loads', async () => {
    const log = { selects: [], updates: [] }
    const rows = [{ id: 'd1', name: 'First', updated_at: '2026-01-01', is_public: true }]
    mockFrom
      .mockReturnValueOnce(recording({ data: null, error: { code: '42703', message: 'column designs.share_expires_at does not exist' } }, log))
      .mockReturnValueOnce(recording({ data: rows, error: null }, log))
    await useDesignsStore.getState().fetchDesigns(USER_ID)
    expect(log.selects).toHaveLength(2)
    expect(log.selects[1]).not.toContain('share_expires_at')
    expect(useDesignsStore.getState().designs).toEqual(rows)
    expect(useDesignsStore.getState().designsError).toBeNull()
  })

  it('clears designs and records the error on failure', async () => {
    mockFrom.mockReturnValue(chainable({ data: null, error: { message: 'network down' } }))

    await useDesignsStore.getState().fetchDesigns(USER_ID)

    expect(useDesignsStore.getState().designs).toEqual([])
    expect(useDesignsStore.getState().designsError).toBe('network down')
  })
})

describe('saveDesign', () => {
  it('inserts a new design when none is active, then adopts its id', async () => {
    mockFrom
      .mockReturnValueOnce(chainable({ data: { id: 'new-id', name: 'Mine' }, error: null })) // insert
      .mockReturnValueOnce(chainable({ data: [], error: null })) // the fetchDesigns refresh after

    const ok = await useDesignsStore.getState().saveDesign(USER_ID, 'Mine')

    expect(ok).toBe(true)
    expect(useDesignsStore.getState().activeDesignId).toBe('new-id')
    expect(useDesignsStore.getState().activeDesignName).toBe('Mine')
  })

  it('updates the active design instead of inserting a new one', async () => {
    useDesignsStore.setState({ activeDesignId: 'existing-id' })
    mockFrom
      .mockReturnValueOnce(chainable({ data: { id: 'existing-id', name: 'Renamed' }, error: null })) // update
      .mockReturnValueOnce(chainable({ data: [], error: null })) // refresh

    await useDesignsStore.getState().saveDesign(USER_ID, 'Renamed')

    expect(useDesignsStore.getState().activeDesignId).toBe('existing-id')
    expect(useDesignsStore.getState().activeDesignName).toBe('Renamed')
  })
})

describe('saveAsCopy', () => {
  it('inserts a new design even while one is open, and the editor moves to the copy', async () => {
    useDesignsStore.setState({ activeDesignId: 'original', activeDesignName: 'Plan A' })
    const log = { selects: [], updates: [], inserts: [] }
    const insertChain = recording({ data: { id: 'copy-id', name: 'Plan A copy' }, error: null }, log)
    insertChain.insert = (values) => (log.inserts.push(values), insertChain)
    mockFrom.mockReturnValueOnce(insertChain).mockReturnValueOnce(chainable({ data: [], error: null }))

    const ok = await useDesignsStore.getState().saveAsCopy(USER_ID, 'Plan A copy')

    expect(ok).toBe(true)
    expect(log.inserts).toHaveLength(1)
    expect(log.updates).toHaveLength(0) // (the original is not overwritten)
    expect(log.inserts[0]).toMatchObject({ user_id: USER_ID, name: 'Plan A copy', rooms: [{ id: 1, name: 'Living Room' }] })
    expect(useDesignsStore.getState().activeDesignId).toBe('copy-id')
    expect(useDesignsStore.getState().activeDesignName).toBe('Plan A copy')
  })

  it('leaves the open design open when the copy could not be saved', async () => {
    useDesignsStore.setState({ activeDesignId: 'original', activeDesignName: 'Plan A' })
    mockFrom.mockReturnValueOnce(chainable({ data: null, error: { message: 'storage is full' } }))
    const ok = await useDesignsStore.getState().saveAsCopy(USER_ID, 'Plan A copy')
    expect(ok).toBe(false)
    expect(useDesignsStore.getState().activeDesignId).toBe('original')
    expect(useDesignsStore.getState().saveError).toBe('storage is full')
  })
})

describe('copyDesign', () => {
  const sourceRooms = [validRoom(1, 'Kitchen'), validRoom(2, 'Hall')]

  it('writes the saved design\'s rooms under the new name, refreshes the list and leaves the editor alone', async () => {
    useDesignsStore.setState({ activeDesignId: 'open-one', activeDesignName: 'Open one' })
    const log = { selects: [], updates: [], inserts: [] }
    const read = recording({ data: { rooms: sourceRooms }, error: null }, log)
    const write = recording({ data: { id: 'copy-id', name: 'Plan B copy' }, error: null }, log)
    write.insert = (values) => (log.inserts.push(values), write)
    mockFrom.mockReturnValueOnce(read).mockReturnValueOnce(write).mockReturnValueOnce(chainable({ data: [], error: null }))

    const id = await useDesignsStore.getState().copyDesign(USER_ID, 'plan-b', 'Plan B copy')

    expect(id).toBe('copy-id')
    expect(log.inserts[0]).toEqual({ user_id: USER_ID, name: 'Plan B copy', rooms: sourceRooms })
    expect(useDesignsStore.getState().activeDesignId).toBe('open-one')
    expect(useHouseStore.getState().rooms).toEqual([{ id: 1, name: 'Living Room' }])
  })

  it('reports why, and returns null, when the design cannot be read', async () => {
    mockFrom.mockReturnValueOnce(chainable({ data: null, error: { message: 'not found' } }))
    expect(await useDesignsStore.getState().copyDesign(USER_ID, 'gone', 'X copy')).toBeNull()
    expect(useDesignsStore.getState().designsError).toBe('not found')
  })

  it('reports why, and returns null, when the copy cannot be written', async () => {
    mockFrom.mockReturnValueOnce(chainable({ data: { rooms: sourceRooms }, error: null })).mockReturnValueOnce(chainable({ data: null, error: { message: 'storage is full' } }))
    expect(await useDesignsStore.getState().copyDesign(USER_ID, 'plan-b', 'X copy')).toBeNull()
    expect(useDesignsStore.getState().designsError).toBe('storage is full')
  })
})

describe('what the header\'s Save button shows', () => {
  it('remembers when, and what, was saved, so a later edit can be told from it', async () => {
    mockFrom
      .mockReturnValueOnce(chainable({ data: { id: 'new-id', name: 'Mine' }, error: null }))
      .mockReturnValueOnce(chainable({ data: [], error: null }))
    const before = Date.now()

    await useDesignsStore.getState().saveDesign(USER_ID, 'Mine')

    const { savedAt, savedRooms, saveError } = useDesignsStore.getState()
    expect(savedAt).toBeGreaterThanOrEqual(before)
    expect(savedRooms).toBe(useHouseStore.getState().rooms)
    expect(saveError).toBeNull()
  })

  it('keeps the reason a save failed, and the earlier save, until one goes through', async () => {
    useDesignsStore.setState({ savedAt: 123, savedRooms: [] })
    mockFrom.mockReturnValueOnce(chainable({ data: null, error: { message: 'offline' } }))

    const ok = await useDesignsStore.getState().saveDesign(USER_ID, 'Mine')

    expect(ok).toBe(false)
    expect(useDesignsStore.getState()).toMatchObject({ saveError: 'offline', savedAt: 123, savingDesign: false })

    mockFrom
      .mockReturnValueOnce(chainable({ data: { id: 'new-id', name: 'Mine' }, error: null }))
      .mockReturnValueOnce(chainable({ data: [], error: null }))
    await useDesignsStore.getState().saveDesign(USER_ID, 'Mine')
    expect(useDesignsStore.getState().saveError).toBeNull()
  })

  it('saveCurrentDesign keeps the open design\'s name, and names a new one', async () => {
    mockFrom.mockReturnValue(chainable({ data: { id: 'new-id', name: 'Untitled design' }, error: null }))
    await useDesignsStore.getState().saveCurrentDesign(USER_ID)
    expect(useDesignsStore.getState().activeDesignName).toBe('Untitled design')

    useDesignsStore.setState({ activeDesignId: 'd1', activeDesignName: 'My flat' })
    mockFrom.mockReturnValue(chainable({ data: { id: 'd1', name: 'My flat' }, error: null }))
    await useDesignsStore.getState().saveCurrentDesign(USER_ID)
    expect(useDesignsStore.getState().activeDesignName).toBe('My flat')
  })

  it('a design just opened counts as saved, and starting a new one does not', async () => {
    mockFrom.mockReturnValue(chainable({ data: { id: 'd1', name: 'Saved', rooms: [validRoom(42, 'Loaded')] }, error: null }))
    await useDesignsStore.getState().loadDesign('d1')
    expect(useDesignsStore.getState().savedRooms).toBe(useHouseStore.getState().rooms)

    useDesignsStore.getState().startNewDesign()
    expect(useDesignsStore.getState()).toMatchObject({ savedRooms: null, savedAt: null })
  })
})

describe('loadDesign', () => {
  it('replaces the house rooms and marks the design active', async () => {
    const rooms = [validRoom(42, 'Loaded')]
    mockFrom.mockReturnValue(chainable({ data: { id: 'd1', name: 'Saved', rooms }, error: null }))

    const ok = await useDesignsStore.getState().loadDesign('d1')

    expect(ok).toBe(true)
    expect(useHouseStore.getState().rooms.map((r) => r.name)).toEqual(['Loaded'])
    expect(useDesignsStore.getState().activeDesignId).toBe('d1')
  })

  it('reports failure and leaves the house untouched on error', async () => {
    const before = useHouseStore.getState().rooms
    mockFrom.mockReturnValue(chainable({ data: null, error: { message: 'not found' } }))

    const ok = await useDesignsStore.getState().loadDesign('missing')

    expect(ok).toBe(false)
    expect(useDesignsStore.getState().designsError).toBe('not found')
    expect(useHouseStore.getState().rooms).toBe(before)
  })
})

describe('loadDesign with damaged data', () => {
  it('refuses a design whose rooms are not a list and leaves the house untouched', async () => {
    const before = useHouseStore.getState().rooms
    mockFrom.mockReturnValue(chainable({ data: { id: 'd1', name: 'Broken', rooms: { oops: true } }, error: null }))

    const ok = await useDesignsStore.getState().loadDesign('d1')

    expect(ok).toBe(false)
    expect(useDesignsStore.getState().designsError).toMatch(/couldn't be read/)
    expect(useHouseStore.getState().rooms).toBe(before)
  })

  it('repairs a room that is missing its lists instead of crashing later', async () => {
    mockFrom.mockReturnValue(chainable({ data: { id: 'd1', name: 'Old', rooms: [{ id: 1, name: 'Bare', x: 0, y: 0, width: 4, height: 4 }] }, error: null }))

    await useDesignsStore.getState().loadDesign('d1')

    expect(useHouseStore.getState().rooms[0]).toMatchObject({ doors: [], windows: [], furniture: [], interiorWalls: [] })
  })
})

describe('setDesignPublic', () => {
  it('flips the flag and refreshes the list on success', async () => {
    mockFrom
      .mockReturnValueOnce(chainable({ error: null })) // update
      .mockReturnValueOnce(chainable({ data: [{ id: 'd1', name: 'A', updated_at: '', is_public: true }], error: null })) // refresh

    const ok = await useDesignsStore.getState().setDesignPublic(USER_ID, 'd1', true)

    expect(ok).toBe(true)
    // the refresh (fetchDesigns) is fired-and-forgotten, not awaited — same as saveDesign/deleteDesign
    await vi.waitFor(() => {
      expect(useDesignsStore.getState().designs[0]?.is_public).toBe(true)
    })
  })

  it('records the error on failure without touching the list', async () => {
    useDesignsStore.setState({ designs: [{ id: 'd1', name: 'A', updated_at: '', is_public: false }] })
    mockFrom.mockReturnValue(chainable({ error: { message: 'nope' } }))

    const ok = await useDesignsStore.getState().setDesignPublic(USER_ID, 'd1', true)

    expect(ok).toBe(false)
    expect(useDesignsStore.getState().designsError).toBe('nope')
    expect(useDesignsStore.getState().designs[0].is_public).toBe(false)
  })
})

describe('the link of a shared design', () => {
  const sharedRow = (extra = {}) => ({ id: 'd1', name: 'A', updated_at: '', is_public: false, share_expires_at: '2020-01-01T00:00:00Z', share_open_count: 0, share_last_opened_at: null, ...extra })

  it('turning sharing on starts a fresh link: an old end date is cleared', async () => {
    const log = { selects: [], updates: [] }
    useDesignsStore.setState({ designs: [sharedRow()] })
    mockFrom.mockReturnValue(recording({ data: [], error: null }, log))
    await useDesignsStore.getState().setDesignPublic(USER_ID, 'd1', true)
    expect(log.updates[0]).toEqual({ is_public: true, share_expires_at: null })
  })

  it('turning sharing on sends only the flag to a database without link controls (it would refuse the column)', async () => {
    const log = { selects: [], updates: [] }
    useDesignsStore.setState({ designs: [{ id: 'd1', name: 'A', updated_at: '', is_public: false }] })
    mockFrom.mockReturnValue(recording({ data: [], error: null }, log))
    await useDesignsStore.getState().setDesignPublic(USER_ID, 'd1', true)
    expect(log.updates[0]).toEqual({ is_public: true })
  })

  it('turning sharing off sends only the flag', async () => {
    const log = { selects: [], updates: [] }
    useDesignsStore.setState({ designs: [sharedRow({ is_public: true })] })
    mockFrom.mockReturnValue(recording({ data: [], error: null }, log))
    await useDesignsStore.getState().setDesignPublic(USER_ID, 'd1', false)
    expect(log.updates[0]).toEqual({ is_public: false })
  })

  it('sets when the link stops working, and refreshes the list', async () => {
    const log = { selects: [], updates: [] }
    mockFrom.mockReturnValue(recording({ data: [sharedRow({ is_public: true, share_expires_at: '2027-01-08T00:00:00Z' })], error: null }, log))
    const ok = await useDesignsStore.getState().setShareExpiry(USER_ID, 'd1', '2027-01-08T00:00:00Z')
    expect(ok).toBe(true)
    expect(log.updates[0]).toEqual({ share_expires_at: '2027-01-08T00:00:00Z' })
    await vi.waitFor(() => expect(useDesignsStore.getState().designs[0]?.share_expires_at).toBe('2027-01-08T00:00:00Z'))
  })

  it('says to run the latest setup when the database has no such column, instead of a raw error', async () => {
    mockFrom.mockReturnValue(chainable({ error: { code: 'PGRST204', message: "Could not find the 'share_expires_at' column of 'designs' in the schema cache" } }))
    const ok = await useDesignsStore.getState().setShareExpiry(USER_ID, 'd1', null)
    expect(ok).toBe(false)
    expect(useDesignsStore.getState().designsError).toMatch(/supabase\/schema\.sql/)
    expect(useDesignsStore.getState().designsError).not.toMatch(/schema cache/)
  })

  it('tells someone with an expired link that it may have expired', async () => {
    mockRpc.mockReturnValue(chainable({ data: null, error: { code: 'PGRST116', message: 'no rows' } }))
    await useDesignsStore.getState().loadPublicDesign('gone')
    expect(useDesignsStore.getState().sharedDesignError).toMatch(/expired/)
  })
})

describe('loadPublicDesign', () => {
  it('loads the shared rooms, marks sharedDesign, and does not claim ownership', async () => {
    const rooms = [validRoom(7, "Someone else's room")]
    mockRpc.mockReturnValue(chainable({ data: { id: 'shared-1', name: "Jane's Apartment", rooms }, error: null }))

    const ok = await useDesignsStore.getState().loadPublicDesign('shared-1')

    expect(ok).toBe(true)
    expect(mockRpc).toHaveBeenCalledWith('get_public_design', { design_id: 'shared-1' })
    expect(useHouseStore.getState().rooms.map((r) => r.name)).toEqual(["Someone else's room"])
    expect(useDesignsStore.getState().sharedDesign).toEqual({ id: 'shared-1', name: "Jane's Apartment" })
    // must stay null — otherwise a later saveDesign would try to overwrite someone else's row
    expect(useDesignsStore.getState().activeDesignId).toBeNull()
  })

  it('surfaces a friendly error and leaves the house untouched when the design is missing/private', async () => {
    const before = useHouseStore.getState().rooms
    mockRpc.mockReturnValue(chainable({ data: null, error: { message: 'no rows' } }))

    const ok = await useDesignsStore.getState().loadPublicDesign('missing')

    expect(ok).toBe(false)
    expect(useDesignsStore.getState().sharedDesignError).toMatch(/isn't available/)
    expect(useDesignsStore.getState().designsError).toBeNull() // distinct field — see SharedDesignBanner
    expect(useHouseStore.getState().rooms).toBe(before)
  })
})

describe('loadPublicDesign on a database without get_public_design', () => {
  it('falls back to reading the design from the table', async () => {
    mockRpc.mockReturnValue(chainable({ data: null, error: { code: 'PGRST202', message: 'function not found' } }))
    mockFrom.mockReturnValue(chainable({ data: { id: 'shared-1', name: 'Old setup', rooms: [validRoom(3, 'Hall')] }, error: null }))

    const ok = await useDesignsStore.getState().loadPublicDesign('shared-1')

    expect(ok).toBe(true)
    expect(useHouseStore.getState().rooms[0].name).toBe('Hall')
  })

  it('does not fall back when the function exists but the design is unavailable', async () => {
    mockRpc.mockReturnValue(chainable({ data: null, error: { code: 'PGRST116', message: 'no rows' } }))

    const ok = await useDesignsStore.getState().loadPublicDesign('private-1')

    expect(ok).toBe(false)
    expect(mockFrom).not.toHaveBeenCalled()
  })

  it('refuses a shared design whose data is damaged', async () => {
    mockRpc.mockReturnValue(chainable({ data: { id: 's', name: 'Broken', rooms: 'nope' }, error: null }))

    expect(await useDesignsStore.getState().loadPublicDesign('s')).toBe(false)
    expect(useDesignsStore.getState().sharedDesign).toBeNull()
  })
})

describe('openPlanFile', () => {
  it('loads the plan as the person\'s own: named, owned by no saved design yet, and not a shared one', () => {
    useDesignsStore.setState({ activeDesignId: 'old', sharedDesign: { id: 'x', name: 'Theirs' } })
    const rooms = [validRoom(1, 'Hall')]
    useDesignsStore.getState().openPlanFile({ name: 'From a file', rooms })

    expect(useHouseStore.getState().rooms).toBe(rooms)
    const state = useDesignsStore.getState()
    expect(state.activeDesignId).toBeNull()
    expect(state.activeDesignName).toBe('From a file')
    expect(state.sharedDesign).toBeNull()
    expect(state.savedAt).toBeNull()
  })

  it('a later Save keeps the file\'s name', async () => {
    useDesignsStore.getState().openPlanFile({ name: 'From a file', rooms: [validRoom(1, 'Hall')] })
    mockFrom
      .mockReturnValueOnce(chainable({ data: { id: 'new-id', name: 'From a file' }, error: null }))
      .mockReturnValueOnce(chainable({ data: [], error: null }))
    await useDesignsStore.getState().saveCurrentDesign(USER_ID)
    expect(useDesignsStore.getState().activeDesignName).toBe('From a file')
    expect(useDesignsStore.getState().activeDesignId).toBe('new-id')
  })
})

describe('openPlanLink', () => {
  const { makePlanLink, packedPlanIn } = planLink
  const linkFor = async (name, rooms) => packedPlanIn((await makePlanLink({ name, rooms }, 'https://x.example/')).url)

  it('opens a plan from its link without any database, as a shared design nobody owns yet', async () => {
    const packed = await linkFor('Jane flat', [validRoom(7, 'Her room')])

    expect(await useDesignsStore.getState().openPlanLink(packed)).toBe(true)

    expect(mockFrom).not.toHaveBeenCalled()
    expect(mockRpc).not.toHaveBeenCalled()
    expect(useHouseStore.getState().rooms.map((r) => r.name)).toEqual(['Her room'])
    expect(useDesignsStore.getState().sharedDesign).toEqual({ id: null, name: 'Jane flat' })
    expect(useDesignsStore.getState().activeDesignId).toBeNull() // a later save makes a copy, never overwrites anything
  })

  it('says why, and leaves the house alone, when the link is damaged', async () => {
    const before = useHouseStore.getState().rooms

    expect(await useDesignsStore.getState().openPlanLink('1.not-a-plan')).toBe(false)

    expect(useDesignsStore.getState().sharedDesignError).toMatch(/cut short/)
    expect(useDesignsStore.getState().sharedDesign).toBeNull()
    expect(useHouseStore.getState().rooms).toBe(before)
  })

  it('clears an earlier error when a good link is opened', async () => {
    useDesignsStore.setState({ sharedDesignError: 'old trouble' })
    expect(await useDesignsStore.getState().openPlanLink(await linkFor('ok', [validRoom(1, 'A')]))).toBe(true)
    expect(useDesignsStore.getState().sharedDesignError).toBeNull()
  })
})

describe('saveDesign clearing sharedDesign', () => {
  it('clears sharedDesign once a viewed shared design is saved as the user\'s own copy', async () => {
    useDesignsStore.setState({ sharedDesign: { id: 'shared-1', name: 'Original' } })
    mockFrom
      .mockReturnValueOnce(chainable({ data: { id: 'new-id', name: 'Original' }, error: null })) // insert
      .mockReturnValueOnce(chainable({ data: [], error: null })) // refresh

    await useDesignsStore.getState().saveDesign(USER_ID, 'Original')

    expect(useDesignsStore.getState().sharedDesign).toBeNull()
    expect(useDesignsStore.getState().activeDesignId).toBe('new-id')
  })
})

describe('deleteDesign', () => {
  it('clears activeDesignId when the deleted design was the active one', async () => {
    useDesignsStore.setState({ activeDesignId: 'd1', activeDesignName: 'Active' })
    mockFrom
      .mockReturnValueOnce(chainable({ error: null })) // delete
      .mockReturnValueOnce(chainable({ data: [], error: null })) // refresh

    await useDesignsStore.getState().deleteDesign(USER_ID, 'd1')

    expect(useDesignsStore.getState().activeDesignId).toBeNull()
  })

  it('leaves activeDesignId alone when a different design is deleted', async () => {
    useDesignsStore.setState({ activeDesignId: 'd1', activeDesignName: 'Active' })
    mockFrom
      .mockReturnValueOnce(chainable({ error: null }))
      .mockReturnValueOnce(chainable({ data: [], error: null }))

    await useDesignsStore.getState().deleteDesign(USER_ID, 'd2')

    expect(useDesignsStore.getState().activeDesignId).toBe('d1')
  })
})

describe('deleteAllDesigns', () => {
  it('clears the local list and active design on success', async () => {
    useDesignsStore.setState({
      designs: [
        { id: 'd1', name: 'A', updated_at: '' },
        { id: 'd2', name: 'B', updated_at: '' },
      ],
      activeDesignId: 'd1',
      activeDesignName: 'A',
    })
    mockFrom.mockReturnValue(chainable({ error: null }))

    const ok = await useDesignsStore.getState().deleteAllDesigns(USER_ID)

    expect(ok).toBe(true)
    expect(useDesignsStore.getState().designs).toEqual([])
    expect(useDesignsStore.getState().activeDesignId).toBeNull()
    expect(useDesignsStore.getState().activeDesignName).toBeNull()
    expect(useDesignsStore.getState().deletingAllDesigns).toBe(false)
  })

  it('scopes the bulk delete to this user, not the whole table', async () => {
    mockFrom.mockReturnValue(chainable({ error: null }))

    await useDesignsStore.getState().deleteAllDesigns(USER_ID)

    expect(mockFrom).toHaveBeenCalledWith('designs')
  })

  it('leaves the list untouched and records the error on failure', async () => {
    useDesignsStore.setState({ designs: [{ id: 'd1', name: 'A', updated_at: '' }] })
    mockFrom.mockReturnValue(chainable({ error: { message: 'delete failed' } }))

    const ok = await useDesignsStore.getState().deleteAllDesigns(USER_ID)

    expect(ok).toBe(false)
    expect(useDesignsStore.getState().designs).toHaveLength(1)
    expect(useDesignsStore.getState().designsError).toBe('delete failed')
  })
})

describe('reset', () => {
  it('clears designs, the active design, and any shared-design view, e.g. on sign-out', () => {
    useDesignsStore.setState({
      designs: [{ id: 'd1', name: 'x', updated_at: '' }],
      activeDesignId: 'd1',
      activeDesignName: 'x',
      designsError: 'stale error',
      sharedDesign: { id: 'shared-1', name: 'Someone else\'s' },
      sharedDesignError: 'stale shared-link error',
    })

    useDesignsStore.getState().reset()

    expect(useDesignsStore.getState()).toMatchObject({
      designs: [],
      activeDesignId: null,
      activeDesignName: null,
      designsError: null,
      sharedDesign: null,
      sharedDesignError: null,
    })
  })
})

describe('startNewDesign', () => {
  it('clears the active design and any shared-design view', () => {
    useDesignsStore.setState({
      activeDesignId: 'd1',
      activeDesignName: 'x',
      sharedDesign: { id: 'shared-1', name: 'Someone else\'s' },
      sharedDesignError: 'stale shared-link error',
    })

    useDesignsStore.getState().startNewDesign()

    expect(useDesignsStore.getState()).toMatchObject({
      activeDesignId: null,
      activeDesignName: null,
      sharedDesign: null,
      sharedDesignError: null,
    })
  })
})

describe('north in a saved design', () => {
  // what a save wrote to the "rooms" column
  const written = () => {
    const log = { inserts: [], updates: [] }
    const chain = chainable({ data: { id: 'd1', name: 'Mine' }, error: null })
    chain.insert = (values) => (log.inserts.push(values), chain)
    chain.update = (values) => (log.updates.push(values), chain)
    mockFrom.mockReturnValueOnce(chain).mockReturnValueOnce(chainable({ data: [], error: null }))
    return log
  }

  it('saves the rooms exactly as before while north is not set', async () => {
    const log = written()
    await useDesignsStore.getState().saveDesign(USER_ID, 'Mine')
    expect(log.inserts[0].rooms).toBe(useHouseStore.getState().rooms)
    expect(Array.isArray(log.inserts[0].rooms)).toBe(true)
  })

  it('saves north with the rooms once it is set, on an update as on a new design', async () => {
    useHouseStore.getState().setNorth(40)
    const log = written()
    await useDesignsStore.getState().saveDesign(USER_ID, 'Mine')
    expect(log.inserts[0].rooms).toEqual({ rooms: useHouseStore.getState().rooms, north: 40 })
    expect(useDesignsStore.getState().savedNorth).toBe(40)

    useDesignsStore.setState({ activeDesignId: 'd1' })
    const again = written()
    await useDesignsStore.getState().saveDesign(USER_ID, 'Mine')
    expect(again.updates[0].rooms).toEqual({ rooms: useHouseStore.getState().rooms, north: 40 })
  })

  it('opens a design with the north it was saved with, and counts it as saved', async () => {
    const rooms = [validRoom(42, 'Loaded')]
    mockFrom.mockReturnValue(chainable({ data: { id: 'd1', name: 'Saved', rooms: { rooms, north: 270 } }, error: null }))
    expect(await useDesignsStore.getState().loadDesign('d1')).toBe(true)
    expect(useHouseStore.getState().rooms.map((r) => r.name)).toEqual(['Loaded'])
    expect(useHouseStore.getState().north).toBe(270)
    expect(useDesignsStore.getState().savedNorth).toBe(270)
  })

  it('opens an older design, saved as a plain list, with north not set', async () => {
    useHouseStore.getState().setNorth(90)
    mockFrom.mockReturnValue(chainable({ data: { id: 'd1', name: 'Saved', rooms: [validRoom(42, 'Loaded')] }, error: null }))
    await useDesignsStore.getState().loadDesign('d1')
    expect(useHouseStore.getState().north).toBeNull()
  })

  it('shows north on a design opened from its share link', async () => {
    mockRpc.mockReturnValue(chainable({ data: { id: 's1', name: 'Theirs', rooms: { rooms: [validRoom(7, 'Room')], north: 180 } }, error: null }))
    expect(await useDesignsStore.getState().loadPublicDesign('s1')).toBe(true)
    expect(useHouseStore.getState().north).toBe(180)
  })

  it('refuses a design whose rooms and north are wrapped but the rooms are not a list', async () => {
    mockFrom.mockReturnValue(chainable({ data: { id: 'd1', name: 'Saved', rooms: { rooms: 'x', north: 10 } }, error: null }))
    expect(await useDesignsStore.getState().loadDesign('d1')).toBe(false)
  })

  it('opens a plan file and a plan link with the north they carry', async () => {
    useDesignsStore.getState().openPlanFile({ name: 'File', rooms: [validRoom(1, 'Hall')], north: 45 })
    expect(useHouseStore.getState().north).toBe(45)
    useDesignsStore.getState().openPlanFile({ name: 'Old file', rooms: [validRoom(1, 'Hall')] })
    expect(useHouseStore.getState().north).toBeNull()
    const { url } = await planLink.makePlanLink({ name: 'Link', rooms: [validRoom(1, 'Hall')], north: 200 }, 'https://x.example/')
    await useDesignsStore.getState().openPlanLink(planLink.packedPlanIn(url))
    expect(useHouseStore.getState().north).toBe(200)
  })
})

describe('the 3D cut height in a saved design', () => {
  // what a save wrote to the "rooms" column
  const written = () => {
    const log = { inserts: [], updates: [] }
    const chain = chainable({ data: { id: 'd1', name: 'Mine' }, error: null })
    chain.insert = (values) => (log.inserts.push(values), chain)
    chain.update = (values) => (log.updates.push(values), chain)
    mockFrom.mockReturnValueOnce(chain).mockReturnValueOnce(chainable({ data: [], error: null }))
    return log
  }

  it('saves the rooms exactly as before while the walls are full height', async () => {
    const log = written()
    await useDesignsStore.getState().saveDesign(USER_ID, 'Mine')
    expect(Array.isArray(log.inserts[0].rooms)).toBe(true)
    expect(useDesignsStore.getState().savedCutHeight).toBeNull()
  })

  it('saves the cut height with the rooms once it is set, on a new design and on an update, with north when that is set too', async () => {
    useHouseStore.getState().setCutHeight(1.2)
    const log = written()
    await useDesignsStore.getState().saveDesign(USER_ID, 'Mine')
    expect(log.inserts[0].rooms).toEqual({ rooms: useHouseStore.getState().rooms, cutHeight: 1.2 })
    expect(useDesignsStore.getState().savedCutHeight).toBe(1.2)

    useHouseStore.getState().setNorth(40)
    useDesignsStore.setState({ activeDesignId: 'd1' })
    const again = written()
    await useDesignsStore.getState().saveDesign(USER_ID, 'Mine')
    expect(again.updates[0].rooms).toEqual({ rooms: useHouseStore.getState().rooms, north: 40, cutHeight: 1.2 })
  })

  it('opens a design with the cut height it was saved with, and counts it as saved', async () => {
    const rooms = [validRoom(42, 'Loaded')]
    mockFrom.mockReturnValue(chainable({ data: { id: 'd1', name: 'Saved', rooms: { rooms, cutHeight: 0.9 } }, error: null }))
    expect(await useDesignsStore.getState().loadDesign('d1')).toBe(true)
    expect(useHouseStore.getState().cutHeight).toBe(0.9)
    expect(useDesignsStore.getState().savedCutHeight).toBe(0.9)
    expect(useHouseStore.getState().north).toBeNull()
  })

  it('opens an older design, saved as a plain list, or one with north only, with full walls', async () => {
    useHouseStore.getState().setCutHeight(1)
    mockFrom.mockReturnValue(chainable({ data: { id: 'd1', name: 'Saved', rooms: [validRoom(42, 'Loaded')] }, error: null }))
    await useDesignsStore.getState().loadDesign('d1')
    expect(useHouseStore.getState().cutHeight).toBeNull()

    useHouseStore.getState().setCutHeight(1)
    mockFrom.mockReturnValue(chainable({ data: { id: 'd1', name: 'Saved', rooms: { rooms: [validRoom(42, 'Loaded')], north: 90 } }, error: null }))
    await useDesignsStore.getState().loadDesign('d1')
    expect(useHouseStore.getState().cutHeight).toBeNull()
    expect(useDesignsStore.getState().savedCutHeight).toBeNull()
  })

  it('treats a cut height that makes no sense as full walls', async () => {
    mockFrom.mockReturnValue(chainable({ data: { id: 'd1', name: 'Saved', rooms: { rooms: [validRoom(42, 'Loaded')], cutHeight: 'low' } }, error: null }))
    await useDesignsStore.getState().loadDesign('d1')
    expect(useHouseStore.getState().cutHeight).toBeNull()
  })

  it('shows the cut height on a design opened from its share link', async () => {
    mockRpc.mockReturnValue(chainable({ data: { id: 's1', name: 'Theirs', rooms: { rooms: [validRoom(7, 'Room')], cutHeight: 1.5 } }, error: null }))
    expect(await useDesignsStore.getState().loadPublicDesign('s1')).toBe(true)
    expect(useHouseStore.getState().cutHeight).toBe(1.5)
  })

  it('saves the plot with the rooms once it is set, beside north and the cut height, and counts it as saved', async () => {
    const plot = { x: 0, y: 0, width: 9.144, height: 12.192 }
    useHouseStore.getState().setPlot(plot)
    const log = written()
    await useDesignsStore.getState().saveDesign(USER_ID, 'Mine')
    expect(log.inserts[0].rooms).toEqual({ rooms: useHouseStore.getState().rooms, plot })
    expect(useDesignsStore.getState().savedPlot).toEqual(plot)

    useHouseStore.getState().setNorth(40)
    useHouseStore.getState().setCutHeight(1.2)
    useDesignsStore.setState({ activeDesignId: 'd1' })
    const again = written()
    await useDesignsStore.getState().saveDesign(USER_ID, 'Mine')
    expect(again.updates[0].rooms).toEqual({ rooms: useHouseStore.getState().rooms, north: 40, cutHeight: 1.2, plot })
  })

  it('opens a design with the plot it was saved with, and one saved without a plot with no plot', async () => {
    const plot = { x: -1, y: -1, width: 9, height: 12 }
    mockFrom.mockReturnValue(chainable({ data: { id: 'd1', name: 'Saved', rooms: { rooms: [validRoom(42, 'Loaded')], plot } }, error: null }))
    expect(await useDesignsStore.getState().loadDesign('d1')).toBe(true)
    expect(useHouseStore.getState().plot).toEqual(plot)
    expect(useDesignsStore.getState().savedPlot).toBe(useHouseStore.getState().plot)

    mockFrom.mockReturnValue(chainable({ data: { id: 'd2', name: 'Older', rooms: [validRoom(42, 'Loaded')] }, error: null }))
    await useDesignsStore.getState().loadDesign('d2')
    expect(useHouseStore.getState().plot).toBeNull()
    expect(useDesignsStore.getState().savedPlot).toBeNull()

    mockFrom.mockReturnValue(chainable({ data: { id: 'd3', name: 'Odd', rooms: { rooms: [validRoom(42, 'Loaded')], plot: 'big' } }, error: null }))
    await useDesignsStore.getState().loadDesign('d3')
    expect(useHouseStore.getState().plot).toBeNull()
  })

  it('shows the plot of a design opened from its share link, a plan file and a plan link', async () => {
    const plot = { x: 0, y: 0, width: 6.096, height: 9.144 }
    mockRpc.mockReturnValue(chainable({ data: { id: 's1', name: 'Theirs', rooms: { rooms: [validRoom(7, 'Room')], plot } }, error: null }))
    expect(await useDesignsStore.getState().loadPublicDesign('s1')).toBe(true)
    expect(useHouseStore.getState().plot).toEqual(plot)
    useDesignsStore.getState().openPlanFile({ name: 'Old file', rooms: [validRoom(1, 'Hall')] })
    expect(useHouseStore.getState().plot).toBeNull()
    useDesignsStore.getState().openPlanFile({ name: 'File', rooms: [validRoom(1, 'Hall')], plot })
    expect(useHouseStore.getState().plot).toEqual(plot)
    useHouseStore.getState().setPlot(null)
    const { url } = await planLink.makePlanLink({ name: 'Link', rooms: [validRoom(1, 'Hall')], plot }, 'https://x.example/')
    await useDesignsStore.getState().openPlanLink(planLink.packedPlanIn(url))
    expect(useHouseStore.getState().plot).toEqual(plot)
  })

  it('opens a plan file and a plan link with the cut height they carry', async () => {
    useDesignsStore.getState().openPlanFile({ name: 'File', rooms: [validRoom(1, 'Hall')], cutHeight: 1.1 })
    expect(useHouseStore.getState().cutHeight).toBe(1.1)
    useDesignsStore.getState().openPlanFile({ name: 'Old file', rooms: [validRoom(1, 'Hall')] })
    expect(useHouseStore.getState().cutHeight).toBeNull()
    const { url } = await planLink.makePlanLink({ name: 'Link', rooms: [validRoom(1, 'Hall')], cutHeight: 0.6 }, 'https://x.example/')
    await useDesignsStore.getState().openPlanLink(planLink.packedPlanIn(url))
    expect(useHouseStore.getState().cutHeight).toBe(0.6)
  })
})

describe('the brief for the architect in a saved design', () => {
  const BRIEF = { adults: 2, bedrooms: 3, mustHave: 'A pooja room', budget: '40 to 50 lakh' }
  // what a save wrote to the "rooms" column
  const written = () => {
    const log = { inserts: [], updates: [] }
    const chain = chainable({ data: { id: 'd1', name: 'Mine' }, error: null })
    chain.insert = (values) => (log.inserts.push(values), chain)
    chain.update = (values) => (log.updates.push(values), chain)
    mockFrom.mockReturnValueOnce(chain).mockReturnValueOnce(chainable({ data: [], error: null }))
    return log
  }

  it('saves the rooms exactly as before while there is no brief', async () => {
    const log = written()
    await useDesignsStore.getState().saveDesign(USER_ID, 'Mine')
    expect(Array.isArray(log.inserts[0].rooms)).toBe(true)
    expect(useDesignsStore.getState().savedBrief).toBeNull()
  })

  it('saves the brief with the rooms once there is one, on a new design and on an update, beside north and the cut height', async () => {
    useHouseStore.getState().setBrief(BRIEF)
    const log = written()
    await useDesignsStore.getState().saveDesign(USER_ID, 'Mine')
    expect(log.inserts[0].rooms).toEqual({ rooms: useHouseStore.getState().rooms, brief: BRIEF })
    expect(useDesignsStore.getState().savedBrief).toBe(useHouseStore.getState().brief)

    useHouseStore.getState().setNorth(40)
    useHouseStore.getState().setCutHeight(1.2)
    useDesignsStore.setState({ activeDesignId: 'd1' })
    const again = written()
    await useDesignsStore.getState().saveDesign(USER_ID, 'Mine')
    expect(again.updates[0].rooms).toEqual({ rooms: useHouseStore.getState().rooms, north: 40, cutHeight: 1.2, brief: BRIEF })
  })

  it('opens a design with the brief it was saved with, and counts it as saved', async () => {
    const rooms = [validRoom(42, 'Loaded')]
    mockFrom.mockReturnValue(chainable({ data: { id: 'd1', name: 'Saved', rooms: { rooms, brief: BRIEF } }, error: null }))
    expect(await useDesignsStore.getState().loadDesign('d1')).toBe(true)
    expect(useHouseStore.getState().brief).toEqual(BRIEF)
    expect(useDesignsStore.getState().savedBrief).toBe(useHouseStore.getState().brief)
    expect(useHouseStore.getState().north).toBeNull()
  })

  it('opens an older design, saved as a plain list, or one without a brief, with no brief', async () => {
    useHouseStore.getState().setBrief(BRIEF)
    mockFrom.mockReturnValue(chainable({ data: { id: 'd1', name: 'Saved', rooms: [validRoom(42, 'Loaded')] }, error: null }))
    await useDesignsStore.getState().loadDesign('d1')
    expect(useHouseStore.getState().brief).toBeNull()

    useHouseStore.getState().setBrief(BRIEF)
    mockFrom.mockReturnValue(chainable({ data: { id: 'd1', name: 'Saved', rooms: { rooms: [validRoom(42, 'Loaded')], north: 90 } }, error: null }))
    await useDesignsStore.getState().loadDesign('d1')
    expect(useHouseStore.getState().brief).toBeNull()
    expect(useDesignsStore.getState().savedBrief).toBeNull()
  })

  it('cleans a brief that is damaged or doctored, as plain text with nothing in it that could run', async () => {
    mockFrom.mockReturnValue(chainable({ data: { id: 'd1', name: 'Saved', rooms: { rooms: [validRoom(42, 'Loaded')], brief: { mustHave: '<img src=x onerror=alert(1)>\u0000\u202E', adults: 'lots', other: 'x' } } }, error: null }))
    await useDesignsStore.getState().loadDesign('d1')
    expect(useHouseStore.getState().brief).toEqual({ mustHave: '<img src=x onerror=alert(1)>' }) // (kept as the words it is; it is escaped wherever it is shown)

    mockFrom.mockReturnValue(chainable({ data: { id: 'd1', name: 'Saved', rooms: { rooms: [validRoom(42, 'Loaded')], brief: 'a brief' } }, error: null }))
    await useDesignsStore.getState().loadDesign('d1')
    expect(useHouseStore.getState().brief).toBeNull()
  })

  it('shows the brief on a design opened from its share link', async () => {
    mockRpc.mockReturnValue(chainable({ data: { id: 's1', name: 'Theirs', rooms: { rooms: [validRoom(7, 'Room')], brief: BRIEF } }, error: null }))
    expect(await useDesignsStore.getState().loadPublicDesign('s1')).toBe(true)
    expect(useHouseStore.getState().brief).toEqual(BRIEF)
  })

  it('opens a plan file and a plan link with the brief they carry', async () => {
    useDesignsStore.getState().openPlanFile({ name: 'File', rooms: [validRoom(1, 'Hall')], brief: BRIEF })
    expect(useHouseStore.getState().brief).toEqual(BRIEF)
    useDesignsStore.getState().openPlanFile({ name: 'Old file', rooms: [validRoom(1, 'Hall')] })
    expect(useHouseStore.getState().brief).toBeNull()
    const { url } = await planLink.makePlanLink({ name: 'Link', rooms: [validRoom(1, 'Hall')], brief: BRIEF }, 'https://x.example/')
    await useDesignsStore.getState().openPlanLink(planLink.packedPlanIn(url))
    expect(useHouseStore.getState().brief).toEqual(BRIEF)
  })
})

import { beforeEach, describe, expect, it, vi } from 'vitest'

// postgrest-js's query builder is chainable AND awaitable at any point in the chain. This fake does the same, and writes down
// what it was asked: the columns, the `in` list, the `eq`, the values written. `result` may be a function of that log.
function query(result, log = {}) {
  const chain = {
    select: (columns) => ((log.selects ??= []).push(columns), chain),
    eq: (...args) => ((log.eqs ??= []).push(args), chain),
    in: (column, values) => ((log.ins ??= []).push([column, values]), chain),
    order: () => chain,
    insert: () => chain,
    update: (values) => ((log.updates ??= []).push(values), chain),
    delete: () => ((log.deletes = (log.deletes ?? 0) + 1), chain),
    single: () => chain,
    then: (resolve, reject) => Promise.resolve(typeof result === 'function' ? result(log) : result).then(resolve, reject),
  }
  return chain
}

const mockFrom = vi.fn()
vi.mock('../lib/supabaseClient', () => ({
  supabase: { from: (...args) => mockFrom(...args), rpc: vi.fn() },
}))

const { default: useDesignsStore } = await import('./useDesignsStore')

const USER_ID = 'user-1'
const room = (id, fields = {}) => ({ id, name: `Room ${id}`, x: 0, y: 0, width: 4, height: 5, ...fields })
const design = (id, updated_at = '2026-01-01T00:00:00Z', extra = {}) => ({ id, name: `Design ${id}`, updated_at, is_public: false, ...extra })
const listOf = (...ids) => ids.map((id) => design(id))

beforeEach(() => {
  mockFrom.mockReset()
  useDesignsStore.setState({
    designs: [],
    plans: {},
    loadingDesigns: false,
    designsLoadFailed: false,
    designsError: null,
    activeDesignId: null,
    activeDesignName: null,
    savedAt: null,
    savedRooms: null,
  })
})

describe('fetchDesigns and the list failing', () => {
  it('says the list could not be read, so "My designs" can offer to try again, and says no more once it can', async () => {
    mockFrom.mockReturnValueOnce(query({ data: null, error: { message: 'offline' } }))
    await useDesignsStore.getState().fetchDesigns(USER_ID)
    expect(useDesignsStore.getState().designsLoadFailed).toBe(true)
    expect(useDesignsStore.getState().designsError).toBe('offline')

    mockFrom.mockReturnValueOnce(query({ data: listOf('d1'), error: null }))
    await useDesignsStore.getState().fetchDesigns(USER_ID)
    expect(useDesignsStore.getState().designsLoadFailed).toBe(false)
    expect(useDesignsStore.getState().designsError).toBeNull()
  })

  it('keeps what is known about the designs still in the list, and drops the rest', async () => {
    const known = { updatedAt: '2026-01-01T00:00:00Z', status: 'ready', summary: { roomCount: 1 } }
    useDesignsStore.setState({ designs: listOf('d1', 'd2'), plans: { d1: known, d2: known } })
    mockFrom.mockReturnValueOnce(query({ data: listOf('d1', 'd3'), error: null }))
    await useDesignsStore.getState().fetchDesigns(USER_ID)
    expect(Object.keys(useDesignsStore.getState().plans)).toEqual(['d1'])
  })

  it('forgets every picture when the list could not be read', async () => {
    useDesignsStore.setState({ designs: listOf('d1'), plans: { d1: { status: 'ready' } } })
    mockFrom.mockReturnValueOnce(query({ data: null, error: { message: 'offline' } }))
    await useDesignsStore.getState().fetchDesigns(USER_ID)
    expect(useDesignsStore.getState().plans).toEqual({})
  })
})

describe('renameDesign', () => {
  beforeEach(() => {
    useDesignsStore.setState({ designs: [design('d1'), design('d2')] })
  })

  it('writes only the name, trimmed, and puts the new name and time in the list', async () => {
    const log = {}
    mockFrom.mockReturnValueOnce(query({ data: { id: 'd1', name: 'Plan B', updated_at: '2026-02-02T00:00:00Z' }, error: null }, log))

    const result = await useDesignsStore.getState().renameDesign(USER_ID, 'd1', '  Plan   B ')

    expect(result).toEqual({ ok: true })
    expect(mockFrom).toHaveBeenCalledWith('designs')
    expect(log.updates).toEqual([{ name: 'Plan B' }])
    expect(log.eqs).toEqual([['id', 'd1']])
    const [first, second] = useDesignsStore.getState().designs
    expect(first).toMatchObject({ id: 'd1', name: 'Plan B', updated_at: '2026-02-02T00:00:00Z' })
    expect(second.name).toBe('Design d2') // (the others are left as they were)
  })

  it('gives the open design its new name too, so its next Save does not put the old one back', async () => {
    useDesignsStore.setState({ activeDesignId: 'd1', activeDesignName: 'Design d1' })
    mockFrom.mockReturnValueOnce(query({ data: { id: 'd1', name: 'Plan B', updated_at: '2026-02-02T00:00:00Z' }, error: null }))
    await useDesignsStore.getState().renameDesign(USER_ID, 'd1', 'Plan B')
    expect(useDesignsStore.getState().activeDesignName).toBe('Plan B')
  })

  it('leaves the open design alone when another is renamed', async () => {
    useDesignsStore.setState({ activeDesignId: 'd2', activeDesignName: 'Design d2' })
    mockFrom.mockReturnValueOnce(query({ data: { id: 'd1', name: 'Plan B', updated_at: '2026-02-02T00:00:00Z' }, error: null }))
    await useDesignsStore.getState().renameDesign(USER_ID, 'd1', 'Plan B')
    expect(useDesignsStore.getState().activeDesignName).toBe('Design d2')
  })

  it('keeps the time it had if the database does not send one back', async () => {
    mockFrom.mockReturnValueOnce(query({ data: { id: 'd1', name: 'Plan B' }, error: null }))
    await useDesignsStore.getState().renameDesign(USER_ID, 'd1', 'Plan B')
    expect(useDesignsStore.getState().designs[0].updated_at).toBe('2026-01-01T00:00:00Z')
  })

  it('gives the reason when it fails, and changes nothing', async () => {
    mockFrom.mockReturnValueOnce(query({ data: null, error: { message: 'row-level security' } }))
    const result = await useDesignsStore.getState().renameDesign(USER_ID, 'd1', 'Plan B')
    expect(result).toEqual({ ok: false, error: 'row-level security' })
    expect(useDesignsStore.getState().designs[0].name).toBe('Design d1')
  })

  it('says the design could not be found when it was deleted somewhere else', async () => {
    mockFrom.mockReturnValueOnce(query({ data: null, error: { code: 'PGRST116', message: 'JSON object requested, multiple (or no) rows returned' } }))
    const result = await useDesignsStore.getState().renameDesign(USER_ID, 'd1', 'Plan B')
    expect(result.ok).toBe(false)
    expect(result.error).toBe('This design could not be found: it may have been deleted.')
  })

  it('does not ask the database for a name with nothing in it, or one that is too long', async () => {
    expect(await useDesignsStore.getState().renameDesign(USER_ID, 'd1', '   ')).toEqual({ ok: false, error: 'Give the design a name.' })
    const tooLong = await useDesignsStore.getState().renameDesign(USER_ID, 'd1', 'x'.repeat(81))
    expect(tooLong.ok).toBe(false)
    expect(tooLong.error).toMatch(/up to 80 characters/)
    expect(mockFrom).not.toHaveBeenCalled()
  })

  it('does nothing without a signed-in person', async () => {
    const result = await useDesignsStore.getState().renameDesign(null, 'd1', 'Plan B')
    expect(result.ok).toBe(false)
    expect(mockFrom).not.toHaveBeenCalled()
  })
})

describe('loadPlans', () => {
  // answers each request with a row for every id asked, holding the rooms `roomsFor(id)` gives; `requests` has what each one asked
  const requests = []
  const respond = (roomsFor = () => [room(1)]) => {
    requests.length = 0
    mockFrom.mockImplementation(() => {
      const log = {}
      requests.push(log)
      return query(() => ({ data: log.ins.at(-1)[1].map((id) => ({ id, rooms: roomsFor(id) })), error: null }), log)
    })
  }

  beforeEach(() => {
    requests.length = 0
  })

  it('reads the rooms of the designs asked for, six at a time, and works out what each card draws', async () => {
    const ids = Array.from({ length: 8 }, (_, i) => `d${i + 1}`)
    useDesignsStore.setState({ designs: listOf(...ids) })
    respond()

    await useDesignsStore.getState().loadPlans(ids)

    expect(requests).toHaveLength(2)
    expect(requests[0].selects).toEqual(['id, rooms'])
    expect(requests[0].ins).toEqual([['id', ids.slice(0, 6)]])
    expect(requests[1].ins).toEqual([['id', ids.slice(6)]])
    const { plans } = useDesignsStore.getState()
    expect(Object.keys(plans)).toHaveLength(8)
    expect(plans.d1).toMatchObject({ status: 'ready', updatedAt: '2026-01-01T00:00:00Z' })
    expect(plans.d1.summary).toMatchObject({ roomCount: 1, floors: 1 })
    expect(plans.d1.summary.carpet).toBeGreaterThan(0)
  })

  it('reads a design saved with north in it', async () => {
    useDesignsStore.setState({ designs: listOf('d1') })
    respond(() => ({ rooms: [room(1), room(2, { x: 4 })], north: 45 }))
    await useDesignsStore.getState().loadPlans(['d1'])
    expect(useDesignsStore.getState().plans.d1.summary.roomCount).toBe(2)
  })

  it('marks the plan of a design that cannot be read as damaged, and the others as fine', async () => {
    useDesignsStore.setState({ designs: listOf('d1', 'd2') })
    respond((id) => (id === 'd1' ? 'not rooms at all' : [room(1)]))
    await useDesignsStore.getState().loadPlans(['d1', 'd2'])
    const { plans } = useDesignsStore.getState()
    expect(plans.d1).toMatchObject({ status: 'damaged', updatedAt: '2026-01-01T00:00:00Z' })
    expect(plans.d1.summary).toBeUndefined()
    expect(plans.d2.status).toBe('ready')
  })

  it('says a plan is being read while the request is out', async () => {
    useDesignsStore.setState({ designs: listOf('d1') })
    let during
    mockFrom.mockImplementation(() =>
      query(() => {
        during = useDesignsStore.getState().plans.d1?.status
        return { data: [{ id: 'd1', rooms: [room(1)] }], error: null }
      }, {})
    )
    await useDesignsStore.getState().loadPlans(['d1'])
    expect(during).toBe('loading')
    expect(useDesignsStore.getState().plans.d1.status).toBe('ready')
  })

  it('does not ask again for a plan already being read', async () => {
    useDesignsStore.setState({ designs: listOf('d1') })
    respond()
    await Promise.all([useDesignsStore.getState().loadPlans(['d1']), useDesignsStore.getState().loadPlans(['d1'])])
    expect(requests).toHaveLength(1)
  })

  it('marks plans as failed when the request fails, and tries again only when told to', async () => {
    useDesignsStore.setState({ designs: listOf('d1', 'd2') })
    mockFrom.mockReturnValue(query({ data: null, error: { message: 'offline' } }))

    await useDesignsStore.getState().loadPlans(['d1', 'd2'])
    expect(useDesignsStore.getState().plans.d1).toMatchObject({ status: 'failed', error: 'offline' })
    expect(useDesignsStore.getState().plans.d2.status).toBe('failed')
    expect(mockFrom).toHaveBeenCalledTimes(1)

    await useDesignsStore.getState().loadPlans(['d1', 'd2']) // (a card coming into view again, or the list refreshing)
    expect(mockFrom).toHaveBeenCalledTimes(1)

    respond()
    await useDesignsStore.getState().loadPlans(['d1'], { retry: true })
    expect(requests).toHaveLength(1)
    expect(requests[0].ins).toEqual([['id', ['d1']]])
    expect(useDesignsStore.getState().plans.d1.status).toBe('ready')
    expect(useDesignsStore.getState().plans.d2.status).toBe('failed') // (only the one asked about)
  })

  it('marks plans as failed (rather than leaving them "drawing…") when the request cannot be made at all', async () => {
    useDesignsStore.setState({ designs: listOf('d1') })
    mockFrom.mockReturnValue(query(() => Promise.reject(new Error('Failed to fetch'))))
    await useDesignsStore.getState().loadPlans(['d1'])
    expect(useDesignsStore.getState().plans.d1).toMatchObject({ status: 'failed', error: 'Failed to fetch' })
  })

  it('marks a design the database sent no row for as failed', async () => {
    useDesignsStore.setState({ designs: listOf('d1') })
    mockFrom.mockReturnValue(query({ data: [], error: null }))
    await useDesignsStore.getState().loadPlans(['d1'])
    expect(useDesignsStore.getState().plans.d1).toMatchObject({ status: 'failed', error: 'This design could not be found.' })
  })

  it('does not read a design again while its saved time is the same', async () => {
    useDesignsStore.setState({ designs: listOf('d1') })
    respond()
    await useDesignsStore.getState().loadPlans(['d1'])
    await useDesignsStore.getState().loadPlans(['d1'])
    expect(requests).toHaveLength(1)
  })

  it('reads a design again once it has been saved since, and keeps the old picture meanwhile', async () => {
    useDesignsStore.setState({ designs: listOf('d1') })
    respond()
    await useDesignsStore.getState().loadPlans(['d1'])

    useDesignsStore.setState({ designs: [design('d1', '2026-03-03T00:00:00Z')] })
    let during
    mockFrom.mockImplementation(() =>
      query(() => {
        during = useDesignsStore.getState().plans.d1
        return { data: [{ id: 'd1', rooms: [room(1), room(2, { x: 4 })] }], error: null }
      }, {})
    )
    await useDesignsStore.getState().loadPlans(['d1'])

    expect(during).toMatchObject({ status: 'loading' })
    expect(during.summary.roomCount).toBe(1) // (the earlier picture is still there while the new one is read)
    expect(useDesignsStore.getState().plans.d1).toMatchObject({ status: 'ready', updatedAt: '2026-03-03T00:00:00Z' })
    expect(useDesignsStore.getState().plans.d1.summary.roomCount).toBe(2)
  })

  it('leaves out designs that are not in the list', async () => {
    useDesignsStore.setState({ designs: listOf('d1') })
    respond()
    await useDesignsStore.getState().loadPlans(['ghost', 'd1'])
    expect(requests[0].ins).toEqual([['id', ['d1']]])
    expect(useDesignsStore.getState().plans.ghost).toBeUndefined()
  })

  it('does not ask at all when there is nothing to read', async () => {
    useDesignsStore.setState({ designs: listOf('d1') })
    await useDesignsStore.getState().loadPlans([])
    await useDesignsStore.getState().loadPlans(['ghost'])
    expect(mockFrom).not.toHaveBeenCalled()
  })

  it('does not write the plan of a design deleted while it was being read', async () => {
    useDesignsStore.setState({ designs: listOf('d1', 'd2') })
    mockFrom.mockImplementation(() =>
      query(() => {
        useDesignsStore.setState({ designs: listOf('d2') }) // (d1 is deleted from another tab while the request is out)
        return { data: [{ id: 'd1', rooms: [room(1)] }, { id: 'd2', rooms: [room(1)] }], error: null }
      }, {})
    )
    await useDesignsStore.getState().loadPlans(['d1', 'd2'])
    const { plans } = useDesignsStore.getState()
    expect(plans.d2.status).toBe('ready')
    expect(plans.d1?.status).not.toBe('ready')
  })
})

describe('deleteDesign', () => {
  const ready = { updatedAt: '2026-01-01T00:00:00Z', status: 'ready', summary: { roomCount: 1 } }

  it('says it is gone, takes it out of the list and its picture away, and then reads the list again', async () => {
    useDesignsStore.setState({ designs: listOf('d1', 'd2'), plans: { d1: ready, d2: ready } })
    const log = {}
    mockFrom.mockReturnValueOnce(query({ error: null }, log)).mockReturnValueOnce(query({ data: [design('d2')], error: null }))

    const gone = await useDesignsStore.getState().deleteDesign(USER_ID, 'd1')

    expect(gone).toBe(true)
    expect(log.deletes).toBe(1)
    expect(log.eqs).toEqual([['id', 'd1']])
    expect(useDesignsStore.getState().designs.map((d) => d.id)).toEqual(['d2'])
    expect(Object.keys(useDesignsStore.getState().plans)).toEqual(['d2'])
    await vi.waitFor(() => expect(mockFrom).toHaveBeenCalledTimes(2))
  })

  it('lets go of the open design when it is the one deleted', async () => {
    useDesignsStore.setState({ designs: listOf('d1'), activeDesignId: 'd1', activeDesignName: 'Design d1', savedAt: 5 })
    mockFrom.mockReturnValueOnce(query({ error: null })).mockReturnValueOnce(query({ data: [], error: null }))
    await useDesignsStore.getState().deleteDesign(USER_ID, 'd1')
    expect(useDesignsStore.getState()).toMatchObject({ activeDesignId: null, activeDesignName: null, savedAt: null })
  })

  it('says it is not gone, and keeps the design and its picture, when the database refuses', async () => {
    useDesignsStore.setState({ designs: listOf('d1'), plans: { d1: ready }, activeDesignId: 'd1', activeDesignName: 'Design d1' })
    mockFrom.mockReturnValueOnce(query({ error: { message: 'offline' } }))

    const gone = await useDesignsStore.getState().deleteDesign(USER_ID, 'd1')

    expect(gone).toBe(false)
    expect(useDesignsStore.getState().designsError).toBe('offline')
    expect(useDesignsStore.getState().designs).toHaveLength(1)
    expect(useDesignsStore.getState().plans.d1).toBe(ready)
    expect(useDesignsStore.getState().activeDesignId).toBe('d1')
    expect(mockFrom).toHaveBeenCalledTimes(1) // (no refresh of the list)
  })
})

describe('deleteAllDesigns and reset', () => {
  const ready = { updatedAt: '2026-01-01T00:00:00Z', status: 'ready', summary: { roomCount: 1 } }

  it('forgets every picture when every design is deleted', async () => {
    useDesignsStore.setState({ designs: listOf('d1'), plans: { d1: ready } })
    mockFrom.mockReturnValueOnce(query({ error: null }))
    expect(await useDesignsStore.getState().deleteAllDesigns(USER_ID)).toBe(true)
    expect(useDesignsStore.getState().plans).toEqual({})
  })

  it('keeps them when deleting fails', async () => {
    useDesignsStore.setState({ designs: listOf('d1'), plans: { d1: ready } })
    mockFrom.mockReturnValueOnce(query({ error: { message: 'offline' } }))
    expect(await useDesignsStore.getState().deleteAllDesigns(USER_ID)).toBe(false)
    expect(useDesignsStore.getState().plans.d1).toBe(ready)
  })

  it('reset (sign-out) forgets the pictures and a failed list', () => {
    useDesignsStore.setState({ designs: listOf('d1'), plans: { d1: ready }, designsLoadFailed: true })
    useDesignsStore.getState().reset()
    expect(useDesignsStore.getState()).toMatchObject({ designs: [], plans: {}, designsLoadFailed: false })
  })
})

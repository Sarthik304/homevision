import { beforeEach, describe, expect, it, vi } from 'vitest'

// postgrest-js's query builder is chainable AND awaitable at any point; this fake does the same and writes down what it was asked.
function query(result, log = {}) {
  const chain = {
    select: (columns) => ((log.selects ??= []).push(columns), chain),
    eq: (...args) => ((log.eqs ??= []).push(args), chain),
    in: (column, values) => ((log.ins ??= []).push([column, values]), chain),
    order: () => chain,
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
const ids = (n) => Array.from({ length: n }, (_, i) => `d${i + 1}`)
const rows = (list) => list.map((id) => ({ id, name: `Design ${id}`, rooms: [], updated_at: '2026-12-01T00:00:00Z' }))

beforeEach(() => mockFrom.mockReset())

describe('readAllDesigns', () => {
  it('reads every saved design in full, a few at a time, and says how far it has got', async () => {
    const list = ids(14)
    const batchLogs = []
    mockFrom.mockImplementation(() => {
      const log = {}
      batchLogs.push(log)
      return query((l) => (l.ins ? { data: rows(l.ins[0][1]), error: null } : { data: list.map((id) => ({ id })), error: null }), log)
    })
    const progress = []

    const result = await useDesignsStore.getState().readAllDesigns(USER_ID, { onProgress: (done, of) => progress.push([done, of]) })

    expect(result.ok).toBe(true)
    expect(result.designs.map((d) => d.id)).toEqual(list)
    const reads = batchLogs.filter((l) => l.ins) // (the first request is the list of ids)
    expect(reads.map((l) => l.ins[0][1].length)).toEqual([6, 6, 2])
    expect(reads[0].selects).toEqual(['id, name, rooms, updated_at'])
    expect(progress).toEqual([[0, 14], [6, 14], [12, 14], [14, 14]])
  })

  it('asks only for this person\'s designs', async () => {
    const log = {}
    mockFrom.mockReturnValueOnce(query({ data: [], error: null }, log))
    await useDesignsStore.getState().readAllDesigns(USER_ID)
    expect(log.eqs).toEqual([['user_id', USER_ID]])
  })

  it('is an empty list, not an error, when nothing is saved', async () => {
    mockFrom.mockReturnValueOnce(query({ data: [], error: null }))
    expect(await useDesignsStore.getState().readAllDesigns(USER_ID)).toEqual({ ok: true, designs: [] })
    expect(mockFrom).toHaveBeenCalledTimes(1) // (no empty request for the designs themselves)
  })

  it('keeps the list\'s order whatever order the database answers in, and skips one deleted meanwhile', async () => {
    mockFrom.mockReturnValueOnce(query({ data: [{ id: 'a' }, { id: 'b' }, { id: 'c' }], error: null }))
    mockFrom.mockReturnValueOnce(query({ data: rows(['c', 'a']), error: null })) // ('b' is gone)
    const result = await useDesignsStore.getState().readAllDesigns(USER_ID)
    expect(result.designs.map((d) => d.id)).toEqual(['a', 'c'])
  })

  it('gives nothing, only the reason, when one part cannot be read: a file with some designs missing would pass for all of them', async () => {
    mockFrom.mockReturnValueOnce(query({ data: ids(8).map((id) => ({ id })), error: null }))
    mockFrom.mockReturnValueOnce(query({ data: rows(ids(6)), error: null }))
    mockFrom.mockReturnValueOnce(query({ data: null, error: { message: 'offline' } }))

    const result = await useDesignsStore.getState().readAllDesigns(USER_ID)

    expect(result).toEqual({ ok: false, error: 'offline' })
  })

  it('fails the same way when the list itself cannot be read, or the request cannot be made at all', async () => {
    mockFrom.mockReturnValueOnce(query({ data: null, error: { message: 'no list' } }))
    expect(await useDesignsStore.getState().readAllDesigns(USER_ID)).toEqual({ ok: false, error: 'no list' })

    mockFrom.mockReturnValueOnce(query(() => Promise.reject(new TypeError('Failed to fetch'))))
    expect((await useDesignsStore.getState().readAllDesigns(USER_ID)).ok).toBe(false)
  })

  it('asks for a sign-in when there is nobody to read for', async () => {
    expect((await useDesignsStore.getState().readAllDesigns(null)).ok).toBe(false)
    expect(mockFrom).not.toHaveBeenCalled()
  })
})

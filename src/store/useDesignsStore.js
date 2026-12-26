import { create } from 'zustand'
import { supabase } from '../lib/supabaseClient'
import useHouseStore from './useHouseStore'
import { fromStoredPlan, toStoredPlan } from '../utils/storedPlan'
import { unpackPlan } from '../utils/planLink'
import { supportsLinkControls } from '../utils/shareExpiry'
import { checkDesignName } from '../utils/designNames'
import { summarizeDesign } from '../utils/designSummary'

const DAMAGED_DESIGN = "This design's data couldn't be read."
// PostgREST's code for "no such function" — the database hasn't had supabase/schema.sql re-run yet
const FUNCTION_MISSING = 'PGRST202'
// ...and for "no such column" when asking for one (a select) or writing one (an update): the same reason
const COLUMN_MISSING = ['42703', 'PGRST204', 'PGRST200']
const isColumnMissing = (error) => COLUMN_MISSING.includes(error?.code)
const NEEDS_LATEST_SETUP = 'Link expiry needs the latest database setup: run supabase/schema.sql again in Supabase. Your link was not changed.'

// what is read about each saved design, with and without the link controls (expiry, opens) that came with a later schema
const DESIGN_COLUMNS = 'id, name, updated_at, is_public'
const DESIGN_COLUMNS_WITH_LINK_CONTROLS = `${DESIGN_COLUMNS}, share_expires_at, share_open_count, share_last_opened_at`
// PostgREST's code for "the one row asked for is not there" (a design deleted from another tab or device)
const NO_ROW = 'PGRST116'
// how many designs' rooms are read from the database in one request, for their pictures
const PLAN_BATCH = 6

// Saved-designs CRUD against Supabase, plus which design is currently loaded/being edited.
const useDesignsStore = create((set, get) => ({
  designs: [], // [{ id, name, updated_at, is_public }] for the signed-in user, newest first
  loadingDesigns: false,
  designsLoadFailed: false, // the list itself could not be read (so "My designs" can offer to try again)
  plans: {}, // { [designId]: { updatedAt, status: 'loading' | 'ready' | 'damaged' | 'failed', summary, error } } what each card draws, read as it comes into view
  savingDesign: false,
  saveError: null, // why the last save failed, until the next one goes through
  savedAt: null, // when this session last saved the design (milliseconds), for the header's "Saved 2:41 pm"
  savedRooms: null, // the rooms as last saved or opened: the plan is "unsaved" once the house is no longer this
  savedNorth: null, // ...and north as it was then (null: not set)
  savedCutHeight: null, // ...and the 3D cut height (null: full walls)
  savedPlot: null, // ...and the plot (null: none)
  savedBrief: null, // ...and the brief for the architect (null: none)
  deletingAllDesigns: false,
  designsError: null,
  activeDesignId: null,
  activeDesignName: null,
  sharedDesign: null, // { id, name } | null — someone else's design opened via share link
  sharedDesignError: null, // separate from designsError so share-link errors show independently

  fetchDesigns: async (userId) => {
    if (!supabase || !userId) return
    set({ loadingDesigns: true, designsError: null })
    const list = (columns) => supabase.from('designs').select(columns).eq('user_id', userId).order('updated_at', { ascending: false })
    let { data, error } = await list(DESIGN_COLUMNS_WITH_LINK_CONTROLS)
    if (isColumnMissing(error)) ({ data, error } = await list(DESIGN_COLUMNS)) // (a database that has not had schema.sql re-run)
    set((state) => ({
      designs: error ? [] : data,
      loadingDesigns: false,
      designsLoadFailed: Boolean(error),
      designsError: error?.message ?? null,
      plans: error || !Array.isArray(data) ? {} : Object.fromEntries(data.filter((d) => state.plans[d.id]).map((d) => [d.id, state.plans[d.id]])), // (only the designs still there)
    }))
  },

  // reads the rooms of these designs (a few at a time) and works out what their cards draw: the picture, the area, the rooms.
  // A design already read (and not saved since) is not read again; one that failed is read again only with `retry`.
  loadPlans: async (ids, { retry = false } = {}) => {
    if (!supabase) return
    const { designs, plans } = get()
    const wanted = ids.filter((id) => {
      const design = designs.find((d) => d.id === id)
      const have = plans[id]
      if (!design) return false
      if (!have) return true
      if (have.status === 'loading') return false
      if (have.status === 'failed') return retry
      return have.updatedAt !== design.updated_at // (saved again since)
    })
    if (wanted.length === 0) return
    const stillThere = (id) => get().designs.some((d) => d.id === id)
    // all of them are marked at once, so a second call made while the batches go out does not read the same designs again
    set((state) => ({ plans: { ...state.plans, ...Object.fromEntries(wanted.map((id) => [id, { ...state.plans[id], status: 'loading' }])) } }))
    for (let from = 0; from < wanted.length; from += PLAN_BATCH) {
      const batch = wanted.slice(from, from + PLAN_BATCH)
      const stamps = Object.fromEntries(batch.map((id) => [id, designs.find((d) => d.id === id).updated_at]))
      let data = null
      let error = null
      try {
        ;({ data, error } = await supabase.from('designs').select('id, rooms').in('id', batch))
      } catch (problem) {
        error = problem // (a request that could not be made at all, so no card is left "drawing…")
      }
      const rows = new Map((data ?? []).map((row) => [row.id, row]))
      set((state) => {
        const next = { ...state.plans }
        batch.filter(stillThere).forEach((id) => {
          const row = rows.get(id)
          if (error || !row) {
            next[id] = { ...next[id], status: 'failed', error: error?.message ?? 'This design could not be found.' }
            return
          }
          const summary = summarizeDesign(row.rooms)
          next[id] = summary ? { updatedAt: stamps[id], status: 'ready', summary } : { updatedAt: stamps[id], status: 'damaged' }
        })
        return { plans: next }
      })
    }
  },

  // reads every saved design of this person in full (name, rooms, when it was last edited), a few at a time, for the download in
  // Account. `onProgress(done, of)` is told after each few. -> { ok: true, designs }, or { ok: false, error } with nothing kept
  // when any part could not be read (a file with some designs missing would pass for a complete one)
  readAllDesigns: async (userId, { onProgress } = {}) => {
    if (!supabase || !userId) return { ok: false, error: 'Sign in to download your designs.' }
    try {
      const { data: list, error: listError } = await supabase.from('designs').select('id').eq('user_id', userId).order('updated_at', { ascending: false })
      if (listError) return { ok: false, error: listError.message }
      const ids = list.map((row) => row.id)
      const designs = []
      onProgress?.(0, ids.length)
      for (let from = 0; from < ids.length; from += PLAN_BATCH) {
        const batch = ids.slice(from, from + PLAN_BATCH)
        const { data, error } = await supabase.from('designs').select('id, name, rooms, updated_at').in('id', batch)
        if (error) return { ok: false, error: error.message }
        const rows = new Map(data.map((row) => [row.id, row]))
        batch.forEach((id) => rows.has(id) && designs.push(rows.get(id))) // (one deleted from another tab meanwhile is simply not there)
        onProgress?.(from + batch.length, ids.length)
      }
      return { ok: true, designs }
    } catch (problem) {
      return { ok: false, error: problem?.message ?? 'The designs could not be read.' } // (a request that could not be made at all)
    }
  },

  // gives a saved design another name: { ok: true }, or { ok: false, error } with a reason to show beside it. Only the name
  // is written; the open design (if this is it) takes the new name too, so its next Save does not put the old one back.
  renameDesign: async (userId, designId, name) => {
    if (!supabase || !userId) return { ok: false, error: 'Sign in to rename a design.' }
    const checked = checkDesignName(name)
    if (checked.error) return { ok: false, error: checked.error }
    const { data, error } = await supabase.from('designs').update({ name: checked.name }).eq('id', designId).select('id, name, updated_at').single()
    if (error) return { ok: false, error: error.code === NO_ROW ? 'This design could not be found: it may have been deleted.' : error.message }
    set((state) => ({
      designs: state.designs.map((d) => (d.id === designId ? { ...d, name: data.name, updated_at: data.updated_at ?? d.updated_at } : d)),
      ...(state.activeDesignId === designId ? { activeDesignName: data.name } : {}),
    }))
    return { ok: true }
  },

  // updates the active design if one is loaded, otherwise inserts a new one (`asCopy`: always a new one, and the editor moves to it)
  saveDesign: async (userId, name, { asCopy = false } = {}) => {
    if (!supabase || !userId) return false
    set({ savingDesign: true, designsError: null })
    const { rooms, north, cutHeight, plot, brief } = useHouseStore.getState()
    const stored = toStoredPlan(rooms, north, cutHeight, plot, brief)
    const activeDesignId = asCopy ? null : get().activeDesignId

    const { data, error } = activeDesignId
      ? await supabase
          .from('designs')
          .update({ name, rooms: stored })
          .eq('id', activeDesignId)
          .select('id, name')
          .single()
      : await supabase
          .from('designs')
          .insert({ user_id: userId, name, rooms: stored })
          .select('id, name')
          .single()

    if (!error) {
      set({ activeDesignId: data.id, activeDesignName: data.name, sharedDesign: null, savedAt: Date.now(), savedRooms: rooms, savedNorth: north, savedCutHeight: cutHeight, savedPlot: plot, savedBrief: brief })
      get().fetchDesigns(userId)
    }
    set({ savingDesign: false, designsError: error?.message ?? null, saveError: error?.message ?? null })
    return !error
  },

  // the plan on screen (edits not yet saved included) as a new design beside the open one, which keeps what it had been
  // saved with; the editor carries on with the copy
  saveAsCopy: (userId, name) => get().saveDesign(userId, name, { asCopy: true }),

  // a copy of a saved design as it was last saved, under a new name; the editor stays where it is.
  // Returns the copy's id, or null (with the reason in designsError) when it could not be made
  copyDesign: async (userId, designId, name) => {
    if (!supabase || !userId) return null
    set({ designsError: null })
    const { data: source, error: readError } = await supabase.from('designs').select('rooms').eq('id', designId).single()
    if (readError) {
      set({ designsError: readError.message })
      return null
    }
    const { data, error } = await supabase.from('designs').insert({ user_id: userId, name, rooms: source.rooms }).select('id, name').single()
    if (error) {
      set({ designsError: error.message })
      return null
    }
    get().fetchDesigns(userId)
    return data.id
  },

  // the header's Save: the open design keeps its name; a new one (or a copy of someone's shared design) gets one
  saveCurrentDesign: (userId) => {
    const { activeDesignName, sharedDesign } = get()
    return get().saveDesign(userId, activeDesignName ?? sharedDesign?.name ?? 'Untitled design')
  },

  loadDesign: async (designId) => {
    if (!supabase) return false
    set({ designsError: null })
    const { data, error } = await supabase
      .from('designs')
      .select('id, name, rooms')
      .eq('id', designId)
      .single()
    if (error) {
      set({ designsError: error.message })
      return false
    }
    const plan = fromStoredPlan(data.rooms)
    if (!plan) {
      set({ designsError: DAMAGED_DESIGN })
      return false
    }
    useHouseStore.getState().loadRooms(plan.rooms, plan.north, plan.cutHeight, plan.plot, plan.brief)
    const { rooms, north, cutHeight, plot, brief } = useHouseStore.getState()
    set({ activeDesignId: data.id, activeDesignName: data.name, sharedDesign: null, saveError: null, savedAt: null, savedRooms: rooms, savedNorth: north, savedCutHeight: cutHeight, savedPlot: plot, savedBrief: brief })
    return true
  },

  // flips a design's shareable-link visibility (RLS enforces owner-only on the backend). Turning it on starts a fresh link,
  // with no end date left over from an earlier one.
  setDesignPublic: async (userId, designId, isPublic) => {
    if (!supabase || !userId) return false
    set({ designsError: null })
    const design = get().designs.find((d) => d.id === designId)
    const fresh = isPublic && design && supportsLinkControls(design) ? { share_expires_at: null } : {}
    const { error } = await supabase.from('designs').update({ is_public: isPublic, ...fresh }).eq('id', designId)
    if (!error) get().fetchDesigns(userId)
    else set({ designsError: error.message })
    return !error
  },

  // when a shared design's link stops working: an ISO time, or null for never
  setShareExpiry: async (userId, designId, expiresAt) => {
    if (!supabase || !userId) return false
    set({ designsError: null })
    const { error } = await supabase.from('designs').update({ share_expires_at: expiresAt }).eq('id', designId)
    if (!error) get().fetchDesigns(userId)
    else set({ designsError: isColumnMissing(error) ? NEEDS_LATEST_SETUP : error.message })
    return !error
  },

  // loads a design shared via its link; leaves activeDesignId untouched so a later save copies rather than overwrites
  loadPublicDesign: async (designId) => {
    if (!supabase) return false
    set({ sharedDesignError: null })
    // The database hands out one public design per id lookup (get_public_design), instead of letting
    // anyone list every public design. The plain table read is the fallback for a database that
    // hasn't been updated with supabase/schema.sql yet.
    let { data, error } = await supabase.rpc('get_public_design', { design_id: designId }).single()
    if (error?.code === FUNCTION_MISSING) {
      ;({ data, error } = await supabase.from('designs').select('id, name, rooms').eq('id', designId).single())
    }
    const plan = error ? null : fromStoredPlan(data?.rooms)
    if (!plan) {
      set({ sharedDesignError: "This design isn't available — its link may have expired, been turned off, or the design been deleted." })
      return false
    }
    useHouseStore.getState().loadRooms(plan.rooms, plan.north, plan.cutHeight, plan.plot, plan.brief)
    set({ activeDesignId: null, activeDesignName: null, savedAt: null, savedRooms: null, sharedDesign: { id: data.id, name: data.name } })
    return true
  },

  // opens a plan carried in its own link (see utils/planLink.js): no account or database involved, and, as with a design
  // opened from its link, nothing here is the viewer's own until they save a copy
  openPlanLink: async (packed) => {
    set({ sharedDesignError: null })
    let plan
    try {
      plan = await unpackPlan(packed)
    } catch (error) {
      set({ sharedDesignError: error.message })
      return false
    }
    useHouseStore.getState().loadRooms(plan.rooms, plan.north, plan.cutHeight, plan.plot, plan.brief)
    set({ activeDesignId: null, activeDesignName: null, savedAt: null, savedRooms: null, sharedDesign: { id: null, name: plan.name } })
    return true
  },

  // a plan from a file the person saved themselves (see utils/planFile.js): it is their own work, so unlike a shared one it is
  // kept in this browser as they edit, and a save keeps its name; it belongs to no saved design until it is saved
  openPlanFile: ({ name, rooms, north = null, cutHeight = null, plot = null, brief = null }) => {
    useHouseStore.getState().loadRooms(rooms, north, cutHeight, plot, brief)
    set({ activeDesignId: null, activeDesignName: name, sharedDesign: null, sharedDesignError: null, saveError: null, savedAt: null, savedRooms: null })
  },

  clearSharedDesign: () => set({ sharedDesign: null, sharedDesignError: null }),

  // -> whether it is gone
  deleteDesign: async (userId, designId) => {
    if (!supabase) return false
    const { error } = await supabase.from('designs').delete().eq('id', designId)
    if (!error) {
      if (get().activeDesignId === designId) set({ activeDesignId: null, activeDesignName: null, savedAt: null, savedRooms: null })
      set((state) => ({ designs: state.designs.filter((d) => d.id !== designId), plans: Object.fromEntries(Object.entries(state.plans).filter(([id]) => id !== designId)) }))
      get().fetchDesigns(userId)
    }
    set({ designsError: error?.message ?? null })
    return !error
  },

  // wipes every saved design for this user (RLS scopes the delete to their own rows)
  deleteAllDesigns: async (userId) => {
    if (!supabase || !userId) return false
    set({ deletingAllDesigns: true, designsError: null })
    const { error } = await supabase.from('designs').delete().eq('user_id', userId)
    set({
      deletingAllDesigns: false,
      designsError: error?.message ?? null,
      ...(error ? {} : { designs: [], plans: {}, activeDesignId: null, activeDesignName: null, savedAt: null, savedRooms: null }),
    })
    return !error
  },

  startNewDesign: () =>
    set({ activeDesignId: null, activeDesignName: null, sharedDesign: null, sharedDesignError: null, saveError: null, savedAt: null, savedRooms: null }),

  // cleared on sign-out
  reset: () =>
    set({
      designs: [],
      plans: {},
      designsLoadFailed: false,
      activeDesignId: null,
      activeDesignName: null,
      designsError: null,
      saveError: null,
      savedAt: null,
      savedRooms: null,
      sharedDesign: null,
      sharedDesignError: null,
    }),
}))

export default useDesignsStore

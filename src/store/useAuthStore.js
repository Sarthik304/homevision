import { create } from 'zustand'
import { supabase } from '../lib/supabaseClient'
import useDesignsStore from './useDesignsStore'
import usePlanPromptStore from './usePlanPromptStore'
import { clearAuthLink, readAuthLink } from '../utils/authLink'
import { passwordUpdateOutcome, resetRequestOutcome } from '../utils/authMessages'

// What the address said when the page was opened (an email link from Supabase, or nothing). It is read here, as this file is
// loaded, because Supabase's own code takes the sign-in out of the address a moment later.
const arrivalLink = typeof window === 'undefined' ? null : readAuthLink(window.location)

// Auth state, backed by Supabase Auth. Kept separate from useHouseStore (house geometry).
const useAuthStore = create((set, get) => ({
  user: null,
  initializing: true, // true until initial session check resolves (avoids a "Sign in" flash)
  authLoading: false,
  authError: null,
  // the screen an email link asks for: 'set-password' (a reset link brought the person in: choose a new password) or
  // 'link-problem' (the link had expired, or had been used); null for neither
  recovery: null,

  // reads existing session, subscribes to future sign-in/sign-out; returns an unsubscribe fn. `arrival` is what an email link
  // left in the address (see utils/authLink.js).
  init: (arrival = arrivalLink) => {
    if (!supabase) {
      set({ initializing: false })
      return () => {}
    }
    if (arrival?.kind === 'problem') set({ recovery: 'link-problem' })
    supabase.auth.getSession().then(({ data }) => {
      const user = data.session?.user ?? null
      // a reset link signs the person in; if no session came out of it, the link was no good
      set({ user, initializing: false, ...(arrival?.kind === 'recovery' ? { recovery: user ? 'set-password' : 'link-problem' } : {}) })
      // the email that confirms a new account has signed the person in: the plan they were working on (kept in this browser
      // while they went to their email) is still on screen, and they are asked what to do with it
      if (arrival?.kind === 'confirmed') {
        if (user) usePlanPromptStore.getState().ask('ask')
        if (typeof window !== 'undefined') clearAuthLink(window) // (so a refresh does not ask again)
      }
    })
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      const user = session?.user ?? null
      set({ user })
      if (event === 'PASSWORD_RECOVERY' && user) set({ recovery: 'set-password' })
      if (event === 'SIGNED_OUT') set({ recovery: null })
      // only a sign-out clears what was loaded for the account: the first report of "nobody is signed in" (INITIAL_SESSION) has
      // nothing to clear, and arrives at a moment when a shared design may already be on screen
      if (!user && event === 'SIGNED_OUT') useDesignsStore.getState().reset()
    })
    return () => subscription.unsubscribe()
  },

  signUp: async (email, password) => {
    if (!supabase) return { ok: false }
    set({ authLoading: true, authError: null })
    const { data, error } = await supabase.auth.signUp({ email, password })
    set({ authLoading: false, authError: error?.message ?? null })
    // if email confirmation is on, signUp succeeds but returns no session yet
    return { ok: !error, needsConfirmation: !error && !data.session }
  },

  signIn: async (email, password) => {
    if (!supabase) return { ok: false }
    set({ authLoading: true, authError: null })
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    set({ authLoading: false, authError: error?.message ?? null })
    return { ok: !error }
  },

  // asks for the email that lets someone choose a new password. -> { ok } (the same for an address with no account, which is
  // what Supabase answers too); a failure that says nothing about the address (offline, too many emails) comes back as the
  // message in authError
  requestPasswordReset: async (email) => {
    if (!supabase) return { ok: false }
    set({ authLoading: true, authError: null })
    let error = null
    try {
      ;({ error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/` }))
    } catch (problem) {
      error = problem
    }
    const { ok, message } = resetRequestOutcome(error)
    set({ authLoading: false, authError: ok ? null : message })
    return { ok }
  },

  // sets a new password for whoever is signed in (the person a reset link brought in, or the one in Account); they stay signed in.
  // -> { ok, expired } (`expired`: the sign-in itself has run out, so the form cannot work again)
  updatePassword: async (password) => {
    if (!supabase) return { ok: false }
    set({ authLoading: true, authError: null })
    let error = null
    try {
      ;({ error } = await supabase.auth.updateUser({ password }))
    } catch (problem) {
      error = problem
    }
    const { message, expired } = error ? passwordUpdateOutcome(error) : { message: null, expired: false }
    set({ authLoading: false, authError: message })
    return { ok: !error, expired }
  },

  // leaves the "choose a new password" / "link no longer works" screen (a person who leaves the first stays signed in, and can
  // change the password later in Account)
  dismissRecovery: () => {
    const cameInByLink = get().recovery === 'set-password' && get().user
    set({ recovery: null, authError: null })
    if (typeof window !== 'undefined') clearAuthLink(window)
    if (cameInByLink) usePlanPromptStore.getState().ask('ask') // (the plan they had open is still there: what should happen to it?)
  },

  // the sign-in from a reset link has run out: the way forward is a new link
  linkExpired: () => set({ recovery: 'link-problem', authError: null }),

  signOut: async () => {
    if (!supabase) return
    await supabase.auth.signOut()
  },

  // permanently deletes the signed-in user's account and all their saved designs
  deleteAccount: async () => {
    if (!supabase) return { ok: false }
    set({ authLoading: true, authError: null })
    const { error } = await supabase.rpc('delete_own_account')
    if (error) {
      set({ authLoading: false, authError: error.message })
      return { ok: false }
    }
    await supabase.auth.signOut() // clears the local session token
    set({ authLoading: false })
    return { ok: true }
  },

  clearAuthError: () => set({ authError: null }),
}))

export default useAuthStore

import { useSyncExternalStore } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'

// Module-level singleton: initialized once per page load, not per component
// mount. Each RedirectIfAuthed/RequireAuth instance used to run its own
// getSession() on mount, so navigating between /signin and /signup (which
// remounts the wrapper) re-triggered isLoading and flashed the full-screen
// spinner like a hard page reload, even though routing stayed client-side.
let snapshot = { session: null as Session | null, isAuthenticated: false, isLoading: true }
const listeners = new Set<() => void>()

function setState(session: Session | null, isLoading: boolean) {
  snapshot = { session, isAuthenticated: !!session, isLoading }
  for (const listener of listeners) listener()
}

supabase.auth.getSession().then(({ data }) => setState(data.session, false))

supabase.auth.onAuthStateChange((_event, newSession) => setState(newSession, false))

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function getSnapshot() {
  return snapshot
}

export function useAuth() {
  return useSyncExternalStore(subscribe, getSnapshot)
}

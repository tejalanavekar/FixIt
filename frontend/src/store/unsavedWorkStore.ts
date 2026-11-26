import { create } from 'zustand'

interface UnsavedWorkStore {
  hasUnsavedWork: boolean
  setHasUnsavedWork: (value: boolean) => void
}

// Tracks whether the Playground has in-progress edits that haven't been
// solved yet, so navigation elsewhere in the app (sidebar links, Home) can
// warn before discarding them. Not persisted — it only matters within the
// current tab's session.
export const useUnsavedWorkStore = create<UnsavedWorkStore>((set) => ({
  hasUnsavedWork: false,
  setHasUnsavedWork: (value) => set({ hasUnsavedWork: value }),
}))

/** Returns true if it's OK to navigate away (nothing unsaved, or the user confirmed). */
export function confirmLeaveIfUnsaved(): boolean {
  if (!useUnsavedWorkStore.getState().hasUnsavedWork) return true
  return window.confirm('You have unsaved changes in your sandbox. Leave anyway?')
}

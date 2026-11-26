import { create } from 'zustand'

interface SidebarState {
  isSidebarOpen: boolean
  toggleSidebar: () => void
  closeSidebar: () => void
}

export const useSidebarStore = create<SidebarState>((set) => ({
  // Open by default on desktop (inline sidebar), closed on mobile (overlay
  // drawer) — otherwise the drawer covers the whole screen on first load.
  isSidebarOpen: typeof window === 'undefined' || window.innerWidth >= 768,
  toggleSidebar: () => set((state) => ({ isSidebarOpen: !state.isSidebarOpen })),
  closeSidebar: () => set({ isSidebarOpen: false }),
}))

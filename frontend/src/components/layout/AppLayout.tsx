import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import Sidebar from '../layout/Sidebar'
import MiniSidebar from './MiniSidebar'
import SettingsModal from './SettingsModal'
import { useSidebarStore } from '../../store/sideBarStore'
import { useSettingsStore } from '../../store/settingsStore'
import { Menu } from 'lucide-react'
import fixitLogo from '../../assets/fixit-logo.png'

interface AppLayoutProps {
  children: React.ReactNode
}

export default function AppLayout({ children }: AppLayoutProps) {
  const navigate = useNavigate()
  const isSettingsOpen = useSettingsStore((s) => s.isOpen)
  const { isSidebarOpen, toggleSidebar, closeSidebar } = useSidebarStore()
  // The store's initial value only reflects the width at first app load —
  // switching to a narrower viewport afterwards (resizing, or devtools'
  // responsive mode on an already-loaded page) doesn't recreate the store,
  // so the drawer stays open unless we react to width changes here too.
  const wasMobileRef = useRef(window.innerWidth < 768)
  useEffect(() => {
    if (window.innerWidth < 768) closeSidebar()
    const handler = () => {
      const isMobile = window.innerWidth < 768
      if (isMobile && !wasMobileRef.current) closeSidebar()
      wasMobileRef.current = isMobile
    }
    window.addEventListener('resize', handler)
    return () => window.removeEventListener('resize', handler)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="relative flex h-screen overflow-hidden bg-canvas">

      {/* ── Desktop sidebar (inline in flex row) ── */}
      <div className="hidden md:block flex-shrink-0">
        {isSidebarOpen ? <Sidebar /> : <MiniSidebar />}
      </div>

      {/* ── Mobile sidebar (fixed overlay drawer) ── */}
      {isSidebarOpen && (
        <>
          <div
            className="fixed inset-0 bg-ink/50 z-30 md:hidden"
            onClick={closeSidebar}
          />
          <div className="fixed inset-y-0 left-0 z-40 md:hidden">
            <Sidebar />
          </div>
        </>
      )}

      {/* ── Main content (always full width on mobile) ── */}
      <main className="flex-1 overflow-y-auto min-w-0 flex flex-col">

        {/* Mobile top bar */}
        <div className="md:hidden flex items-center gap-3 px-4 py-3 border-b border-line bg-panel flex-shrink-0">
          <button
            onClick={toggleSidebar}
            className="text-mute"
            aria-label="Open menu"
          >
            <Menu size={20} />
          </button>
          <button onClick={() => navigate('/home')} className="flex items-center gap-2">
            <img src={fixitLogo} alt="" className="w-6 h-6 rounded" />
            <span className="font-semibold text-sm text-ink font-display">Fix<span style={{ color: '#7e14ff' }}>It</span></span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {children}
        </div>
      </main>

      {/* Mounted only while open, so its form state is fresh on each open. */}
      {isSettingsOpen && <SettingsModal />}
    </div>
  )
}

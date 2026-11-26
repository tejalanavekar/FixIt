import { useSidebarStore } from '../../store/sideBarStore'
import { Menu } from 'lucide-react'

export default function MiniSidebar() {
  const { toggleSidebar } = useSidebarStore()

  return (
    <div className="w-14 h-screen flex flex-col items-center pt-4 border-r border-line bg-panel">
      <button
        onClick={toggleSidebar}
        aria-label="Open sidebar"
        className="flex h-9 w-9 items-center justify-center rounded-lg text-mute transition hover:bg-panel2 hover:text-ink"
      >
        <Menu size={20} />
      </button>
    </div>
  )
}

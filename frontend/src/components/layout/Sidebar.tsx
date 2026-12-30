import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import type { Session } from '@supabase/supabase-js'
import { useThemeStore, resetThemeOnLogout, type ThemeChoice } from '../../store/themeStore'
import { useSidebarStore } from '../../store/sideBarStore'
import { useSessionsStore } from '../../store/sessionsStore'
import { useSettingsStore } from '../../store/settingsStore'
import { confirmLeaveIfUnsaved } from '../../store/unsavedWorkStore'
import { updateSession, deleteSession, type SessionRow } from '../../services/session.service'
import { User, Settings, LogOut, Pin, Pencil, Trash2, Sun, Moon, Monitor, PanelLeftClose, Plus, MoreHorizontal } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import fixitLogo from '../../assets/fixit-logo.png'

const THEME_OPTIONS: { value: ThemeChoice; label: string; icon: LucideIcon }[] = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor }
]

function groupSessions(sessions: SessionRow[]) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const weekAgo = new Date(today)
  weekAgo.setDate(weekAgo.getDate() - 7)

  const groups: { today: SessionRow[]; pastWeek: SessionRow[]; earlier: SessionRow[] } = {
    today: [],
    pastWeek: [],
    earlier: []
  }

  for (const s of sessions) {
    const created = new Date(s.created_at)
    if (created >= today) groups.today.push(s)
    else if (created >= weekAgo) groups.pastWeek.push(s)
    else groups.earlier.push(s)
  }
  return groups
}

//component for sidebar, at start session is null as user not logged in
export default function Sidebar() {
  const navigate = useNavigate()
  const [session, setSession] = useState<Session | null>(null)
  const { sessions, loadSessions, setSessions } = useSessionsStore()
  const { closeSidebar } = useSidebarStore()
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [openRowMenuId, setOpenRowMenuId] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editValue, setEditValue] = useState('')
  const editInputRef = useRef<HTMLInputElement>(null)
  const { theme, setTheme } = useThemeStore()
  const { toggleSidebar } = useSidebarStore()
  const openSettings = useSettingsStore((s) => s.open)

  useEffect(() => {
    const getSesssion = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      setSession(session)
    }
    getSesssion()
    loadSessions()
    // Run once on mount: loadSessions is a stable zustand action.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (editingId) editInputRef.current?.focus()
  }, [editingId])

  //Logout function, returns back to the signin page
  const handleLogout = async () => {
    if (!confirmLeaveIfUnsaved()) return
    await supabase.auth.signOut()
    resetThemeOnLogout()
    navigate('/signin')
  }

  //to get the initial values
  const getInitials = (email: string) => {
    return email.charAt(0).toUpperCase()
  }

  const closeOnMobile = () => { if (window.innerWidth < 768) closeSidebar() }

  const openSession = (s: SessionRow) => {
    if (!confirmLeaveIfUnsaved()) return
    navigate('/playground', { state: { userInput: s.user_input, sessionId: s.id } })
    closeOnMobile()
  }

  const startRename = (s: SessionRow) => {
    setOpenRowMenuId(null)
    setEditingId(s.id)
    setEditValue(s.title)
  }

  const commitRename = async (s: SessionRow) => {
    const newTitle = editValue.trim()
    setEditingId(null)
    if (!newTitle || newTitle === s.title) return
    try {
      const updated = await updateSession(s.id, { title: newTitle })
      setSessions((prev) => prev.map((row) => (row.id === s.id ? { ...row, title: updated.title } : row)))
    } catch {
      // best-effort — leave the title as-is if the rename fails
    }
  }

  const handleTogglePin = async (s: SessionRow) => {
    setOpenRowMenuId(null)
    try {
      const updated = await updateSession(s.id, { bookmarked: !s.bookmarked })
      setSessions((prev) => prev.map((row) => (row.id === s.id ? { ...row, bookmarked: updated.bookmarked } : row)))
    } catch {
      // best-effort
    }
  }

  const handleDelete = async (s: SessionRow) => {
    setOpenRowMenuId(null)
    if (!window.confirm(`Delete "${s.title}"? This can't be undone.`)) return
    try {
      await deleteSession(s.id)
      setSessions((prev) => prev.filter((row) => row.id !== s.id))
    } catch {
      // best-effort
    }
  }

  // Pinned sessions get their own section up top and are left out of the
  // time-based groups below, so each session renders exactly once — a
  // session appearing in two groups at once was why the row menu (which is
  // keyed only by session id) used to pop open twice for pinned rows.
  const pinned = sessions.filter((s) => s.bookmarked)
  const groups = groupSessions(sessions.filter((s) => !s.bookmarked))

  const renderSessionGroup = (label: string, rows: SessionRow[]) => {
    if (rows.length === 0) return null
    return (
      <div className="mb-4">
        <p className="text-mute text-xs font-mono font-medium uppercase tracking-wider mb-2 px-2">{label}</p>
        {rows.map((s) => (
          <div key={s.id} className="relative group">
            {editingId === s.id ? (
              <input
                ref={editInputRef}
                value={editValue}
                onChange={(e) => setEditValue(e.target.value)}
                onBlur={() => commitRename(s)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') e.currentTarget.blur()
                  if (e.key === 'Escape') setEditingId(null)
                }}
                className="w-full pl-2 pr-7 py-1.5 rounded-lg text-sm border outline-none bg-panel2 text-ink border-accent"
              />
            ) : (
              <button
                onClick={() => openSession(s)}
                className="w-full text-left pl-2 pr-7 py-1.5 rounded-lg transition text-sm truncate flex items-center gap-1.5 text-ink hover:bg-panel2"
              >
                <span className={`h-1.5 w-1.5 flex-none rounded-full ${s.is_solved ? 'bg-ok' : 'bg-err'}`} />
                {s.bookmarked && <Pin size={12} className="flex-shrink-0 text-mute" />}
                <span className="truncate">{s.title}</span>
              </button>
            )}

            {editingId !== s.id && (
            <button
              onClick={(e) => { e.stopPropagation(); setOpenRowMenuId(openRowMenuId === s.id ? null : s.id) }}
              className="absolute right-1 top-1/2 -translate-y-1/2 p-1 rounded opacity-0 group-hover:opacity-100 transition text-mute hover:text-ink hover:bg-line"
              aria-label="Session options"
            >
              <MoreHorizontal size={15} />
            </button>
            )}

            {openRowMenuId === s.id && (
              <>
                <button
                  className="fixed inset-0 z-10 cursor-default"
                  onClick={() => setOpenRowMenuId(null)}
                  aria-label="Close menu"
                />
                <div className="absolute right-1 top-full mt-1 w-36 rounded-lg border shadow-lg z-20 overflow-hidden bg-panel border-line">
                  <button
                    onClick={() => handleTogglePin(s)}
                    className="w-full text-left px-3 py-2 text-sm transition flex items-center gap-2 text-ink hover:bg-panel2"
                  >
                    <Pin size={13} /> {s.bookmarked ? 'Unpin' : 'Pin'}
                  </button>
                  <button
                    onClick={() => startRename(s)}
                    className="w-full text-left px-3 py-2 text-sm transition flex items-center gap-2 text-ink hover:bg-panel2"
                  >
                    <Pencil size={13} /> Rename
                  </button>
                  <button
                    onClick={() => handleDelete(s)}
                    className="w-full text-left px-3 py-2 text-sm transition flex items-center gap-2 text-err hover:bg-panel2"
                  >
                    <Trash2 size={13} /> Delete
                  </button>
                </div>
              </>
            )}
          </div>
        ))}
      </div>
    )
  }

  return (
    <aside className="w-72 h-screen border-r flex flex-col bg-panel border-line">

      {/* Logo */}
      <div className="px-4 pt-4 pb-2 flex items-center justify-between">
        <button
          onClick={() => navigate('/home')}
          className="flex items-center gap-2"
        >
          <img src={fixitLogo} alt="" className="w-8 h-8 rounded-lg" />
          <span className="font-semibold text-ink font-display">Fix<span style={{ color: '#7e14ff' }}>It</span></span>
        </button>

        <button
          onClick={toggleSidebar}
          aria-label="Collapse sidebar"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-mute transition hover:bg-panel2 hover:text-ink"
        >
          <PanelLeftClose size={18} />
        </button>
      </div>

      {/*New Session Button */}
      <div className="p-3 pt-1 pb-3">
        <button
          onClick={() => { if (!confirmLeaveIfUnsaved()) return; navigate('/home'); closeOnMobile() }}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-lg border transition text-sm border-line text-ink hover:bg-panel2 hover:border-accent"
        >
          <Plus size={15} />
          <span>New Session</span>
        </button>
      </div>

      {/* Session History List — scrolls independently of the footer below */}
      <div className="flex-1 overflow-y-auto px-3 py-2 scrollbar-hover">
        {renderSessionGroup('Pinned', pinned)}
        {renderSessionGroup('Today', groups.today)}
        {renderSessionGroup('Past Week', groups.pastWeek)}
        {renderSessionGroup('Earlier', groups.earlier)}
      </div>

      {/* Footer — fixed at the bottom, never scrolls with the session list */}
      <div className="p-3 border-t flex-shrink-0 border-line">
        {/* User Avatar — opens Profile/Settings/Logout menu */}
        <div className="relative">
          {isMenuOpen && (
            <>
              <button
                className="fixed inset-0 z-10 cursor-default"
                onClick={() => setIsMenuOpen(false)}
                aria-label="Close menu"
              />
              <div className="absolute bottom-full left-0 mb-2 w-full rounded-lg border shadow-lg z-20 overflow-hidden bg-panel border-line">
                <button
                  onClick={() => { if (!confirmLeaveIfUnsaved()) return; setIsMenuOpen(false); navigate('/profile'); closeOnMobile() }}
                  className="w-full text-left px-3 py-2 text-sm transition flex items-center gap-2 text-ink hover:bg-panel2"
                >
                  <User size={14} /> Profile
                </button>
                <button
                  onClick={() => { setIsMenuOpen(false); openSettings() }}
                  className="w-full text-left px-3 py-2 text-sm transition flex items-center gap-2 text-ink hover:bg-panel2"
                >
                  <Settings size={14} /> Settings
                </button>

                {/* Appearance — switch theme without opening Settings */}
                <div className="px-3 py-2 border-t border-line">
                  <p className="text-[11px] font-mono uppercase tracking-wider mb-1.5 text-mute">
                    Appearance
                  </p>
                  <div className="flex gap-1 p-0.5 rounded-lg bg-panel2">
                    {THEME_OPTIONS.map(({ value, label, icon: Icon }) => (
                      <button
                        key={value}
                        onClick={() => setTheme(value)}
                        aria-label={label}
                        aria-pressed={theme === value}
                        title={label}
                        className={`flex-1 flex items-center justify-center py-1.5 rounded-md transition
                          ${theme === value
                            ? 'bg-panel text-ink shadow-sm'
                            : 'text-mute hover:text-ink'
                          }`}
                      >
                        <Icon size={14} />
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  onClick={handleLogout}
                  className="w-full text-left px-3 py-2 text-sm transition flex items-center gap-2 text-err hover:bg-panel2"
                >
                  <LogOut size={14} /> Logout
                </button>
              </div>
            </>
          )}

          <button
            onClick={() => setIsMenuOpen((open) => !open)}
            className="w-full flex items-center gap-3 px-2 py-2 rounded-lg transition hover:bg-panel2"
          >
            <div className="w-8 h-8 rounded-full bg-accent flex items-center justify-center flex-shrink-0">
              <span className="text-white text-sm font-medium">
                {session?.user?.email ? getInitials(session.user.email) : '?'}
              </span>
            </div>
            <div className="flex-1 min-w-0 text-left">
              <p className="text-sm truncate text-ink">
                {session?.user?.email || 'Loading...'}
              </p>
            </div>
          </button>
        </div>
      </div>
    </aside>
  )
}

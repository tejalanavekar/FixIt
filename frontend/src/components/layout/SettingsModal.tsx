import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase'
import { getProfile, updateProfile, deleteAccount } from '../../services/session.service'
import { apiErrorMessage } from '../../services/api'
import { useThemeStore, resetThemeOnLogout, type ThemeChoice } from '../../store/themeStore'
import { useSettingsStore } from '../../store/settingsStore'
import { useEditorSettingsStore } from '../../store/editorSettingsStore'
import { useAppearanceStore, ACCENT_HEX, type AccentColor } from '../../store/appearanceStore'
import { User, Palette, Bell, Keyboard, Lock, CreditCard, LogOut, Sun, Moon, Monitor, X, Settings as SettingsIcon } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

type NavItem = 'account' | 'appearance' | 'notifications' | 'editor' | 'privacy' | 'billing'

const NAV: { id: NavItem; label: string; icon: LucideIcon }[] = [
  { id: 'account', label: 'Account', icon: User },
  { id: 'appearance', label: 'Appearance', icon: Palette },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'editor', label: 'Editor', icon: Keyboard },
  { id: 'privacy', label: 'Privacy', icon: Lock },
  { id: 'billing', label: 'Billing', icon: CreditCard },
]

const THEME_CHOICES: { value: ThemeChoice; label: string; icon: LucideIcon }[] = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
]

// Reusable toggle button
function Toggle({ on, onChange, disabled }: { on: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <button
      onClick={() => !disabled && onChange(!on)}
      disabled={disabled}
      className={`relative w-11 h-6 rounded-full transition-colors flex-shrink-0 ${on ? 'bg-accent' : 'bg-line'} ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
    >
      <span
        className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${on ? 'translate-x-5' : 'translate-x-0'}`}
      />
    </button>
  )
}

// A small honest tag for controls that don't do anything real yet, so the UI
// itself never implies a setting has an effect it doesn't.
function ComingSoonTag() {
  return (
    <span className="text-[10px] font-mono uppercase tracking-wide text-mute bg-panel2 px-1.5 py-0.5 rounded border border-line flex-shrink-0">
      Coming soon
    </span>
  )
}

function NotWiredBanner({ text }: { text: string }) {
  return (
    <div className="rounded-xl border border-dashed border-line bg-panel2 px-4 py-3 mb-6 text-xs text-mute">
      {text}
    </div>
  )
}

const selectCls = 'bg-panel2 border border-line text-ink text-sm rounded-lg px-3 py-1.5 outline-none focus:border-accent cursor-pointer'
const inputCls = 'w-64 px-3 py-2 rounded-lg border border-line bg-panel2 text-ink text-sm outline-none focus:border-accent transition'
const rowCls = 'flex items-center justify-between gap-4 py-4 border-b border-line last:border-0'
const primaryBtnCls = 'bg-accent hover:brightness-110 disabled:opacity-50 text-white px-5 py-2 rounded-lg text-sm font-semibold transition'
const ghostBtnCls = 'text-sm px-4 py-2 rounded-lg border border-line text-ink hover:bg-panel2 transition'
const cardCls = 'rounded-2xl border border-line bg-panel p-6 mb-5'

export default function SettingsModal() {
  const { theme, setTheme } = useThemeStore()
  const { accent, setAccent } = useAppearanceStore()
  const { isOpen, close } = useSettingsStore()
  const editorStore = useEditorSettingsStore()
  const [activeTab, setActiveTab] = useState<NavItem>('account')

  // ── Account ──
  const [fullName, setFullName] = useState('')
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [avatarUrl, setAvatarUrl] = useState('')
  const [saveMsg, setSaveMsg] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [showPasswordSection, setShowPasswordSection] = useState(false)
  const [oldPassword, setOldPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [retypePassword, setRetypePassword] = useState('')
  const [passwordMsg, setPasswordMsg] = useState<{ text: string; ok: boolean } | null>(null)
  const [isSavingPw, setIsSavingPw] = useState(false)

  // ── Delete account ──
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [deleteConfirmText, setDeleteConfirmText] = useState('')
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  // ── Notifications — UI-only for now; see NotWiredBanner below. ──
  const [notifs, setNotifs] = useState({
    sessionReminders: true,
    weeklyDigest: true,
    streakAlerts: true,
    productUpdates: false,
    emailNotifications: true,
  })

  // ── Privacy — UI-only for now; see NotWiredBanner below. ──
  const [privacy, setPrivacy] = useState({
    publicProfile: false,
    shareActivity: true,
    usageAnalytics: true,
  })

  // ── Editor local draft (so "Save changes" is explicit) ──
  const [editorDraft, setEditorDraft] = useState({
    fontFamily: editorStore.fontFamily,
    fontSize: editorStore.fontSize,
    tabSize: editorStore.tabSize,
    lineNumbers: editorStore.lineNumbers,
    wordWrap: editorStore.wordWrap,
    minimap: editorStore.minimap,
  })
  const [editorSaved, setEditorSaved] = useState(false)

  useEffect(() => {
    if (!isOpen) return
    const load = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      setEmail(user.email ?? '')
      setFullName(user.user_metadata?.full_name ?? '')
      const profile = await getProfile()
      setUsername(profile.username ?? '')
      setAvatarUrl(profile.avatarUrl ?? '')
    }
    load().catch(() => {})
    // The editor draft needs no sync here: AppLayout mounts this modal only
    // while it is open, so the useState initializer above already reads the
    // stored values on every open.
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen, close])

  if (!isOpen) return null

  // ── Account handlers ──
  const handleSaveAccount = async () => {
    setIsSaving(true)
    setSaveMsg(null)
    try {
      await updateProfile({ username, fullName, avatarUrl })
      setSaveMsg('Changes saved.')
    } catch (err) {
      // Surfaces "That username is already taken." instead of a blanket failure.
      setSaveMsg(apiErrorMessage(err, 'Failed to save. Please try again.'))
    } finally {
      setIsSaving(false)
    }
  }

  const handleChangePassword = async () => {
    setPasswordMsg(null)
    if (newPassword !== retypePassword) {
      setPasswordMsg({ text: 'New passwords do not match.', ok: false }); return
    }
    if (newPassword.length < 6) {
      setPasswordMsg({ text: 'Password must be at least 6 characters.', ok: false }); return
    }
    setIsSavingPw(true)
    try {
      const { error: authErr } = await supabase.auth.signInWithPassword({ email, password: oldPassword })
      if (authErr) { setPasswordMsg({ text: 'Old password is incorrect.', ok: false }); return }
      const { error } = await supabase.auth.updateUser({ password: newPassword })
      if (error) throw error
      setPasswordMsg({ text: 'Password updated successfully.', ok: true })
      setOldPassword(''); setNewPassword(''); setRetypePassword('')
      setShowPasswordSection(false)
    } catch {
      setPasswordMsg({ text: 'Failed to update password.', ok: false })
    } finally {
      setIsSavingPw(false)
    }
  }

  const handleSaveEditor = () => {
    editorStore.setFontFamily(editorDraft.fontFamily)
    editorStore.setFontSize(editorDraft.fontSize)
    editorStore.setTabSize(editorDraft.tabSize)
    editorStore.setLineNumbers(editorDraft.lineNumbers)
    editorStore.setWordWrap(editorDraft.wordWrap)
    editorStore.setMinimap(editorDraft.minimap)
    setEditorSaved(true)
    setTimeout(() => setEditorSaved(false), 2000)
  }

  const handleSignOut = async () => {
    await supabase.auth.signOut()
    resetThemeOnLogout()
    close()
    window.location.href = '/signin'
  }

  const handleDeleteAccount = async () => {
    if (deleteConfirmText !== 'DELETE') return
    setIsDeleting(true)
    setDeleteError(null)
    try {
      await deleteAccount()
      // The account is already gone server-side at this point, so signOut can
      // legitimately error on an invalid session — that's not a reason to stop.
      await supabase.auth.signOut().catch(() => {})
      resetThemeOnLogout()
      close()
      window.location.href = '/signin?deleted=1'
    } catch (err) {
      setDeleteError(apiErrorMessage(err, 'Failed to delete account. Please try again.'))
      setIsDeleting(false)
    }
  }

  const initial = email ? email.charAt(0).toUpperCase() : '?'

  return (
    <>
      <div className="fixed inset-0 z-40 bg-ink/50 backdrop-blur-sm" onClick={close} />

      {/* On mobile: full-screen. On desktop: centered modal, wider than before
          to match the Profile page's more generous scale. */}
      <div className="fixed z-50 inset-0 flex md:items-center md:justify-center pointer-events-none">
        <div
          className="relative flex flex-col md:flex-row w-full md:max-w-3xl md:rounded-2xl border border-line shadow-2xl overflow-hidden pointer-events-auto bg-panel"
          style={{ height: '100%', maxHeight: '100dvh', ...(window.innerWidth >= 768 ? { maxHeight: '85vh', minHeight: 520, height: 'auto' } : {}) }}
        >

          {/* Mobile: horizontal tab strip at top */}
          <div className="md:hidden flex-shrink-0 border-b border-line bg-panel2">
            <div className="flex items-center justify-between px-4 pt-3 pb-1">
              <h2 className="text-base font-bold text-ink flex items-center gap-1.5 font-display">
                <SettingsIcon size={16} className="text-mute" /> Settings
              </h2>
              <button onClick={close} className="text-mute"><X size={18} /></button>
            </div>
            <div className="flex flex-wrap px-2 pb-2 gap-1">
              {NAV.map((item) => (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs whitespace-nowrap transition flex-shrink-0
                    ${activeTab === item.id
                      ? 'bg-accent text-white font-medium'
                      : 'text-mute hover:bg-panel'
                    }`}
                >
                  <item.icon size={14} />
                  {item.label}
                </button>
              ))}
              <button
                onClick={handleSignOut}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs whitespace-nowrap text-err hover:bg-err/10 transition flex-shrink-0"
              >
                <LogOut size={14} /> Sign out
              </button>
            </div>
          </div>

          {/* Desktop: vertical left nav */}
          <div className="hidden md:flex w-52 flex-col flex-shrink-0 border-r border-line bg-panel2 p-5">
            <h2 className="text-base font-bold mb-5 text-ink flex items-center gap-2 font-display">
              <SettingsIcon size={16} className="text-mute" /> Settings
            </h2>
            <nav className="flex-1 space-y-0.5">
              {NAV.map((item) => (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm transition text-left
                    ${activeTab === item.id
                      ? 'bg-panel text-ink font-medium shadow-sm'
                      : 'text-mute hover:bg-panel hover:text-ink'
                    }`}
                >
                  <item.icon size={16} />
                  {item.label}
                </button>
              ))}
            </nav>
            <button
              onClick={handleSignOut}
              className="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm text-err hover:bg-err/10 transition mt-2"
            >
              <LogOut size={16} /> Sign out
            </button>
          </div>

          {/* Right content — scrolls inside the modal, never the page behind it */}
          <div className="flex-1 overflow-y-auto p-6 md:p-10 relative">
            {/* Close button desktop only — mobile uses the X in the tab strip */}
            <button
              onClick={close}
              className="hidden md:flex absolute top-6 right-6 w-8 h-8 items-center justify-center rounded-full text-mute hover:bg-panel2 hover:text-ink transition"
            >
              <X size={18} />
            </button>

            {/* ── ACCOUNT ── */}
            {activeTab === 'account' && (
              <div>
                <h3 className="text-2xl font-bold mb-1 text-ink font-display">Account</h3>
                <p className="text-sm mb-6 text-mute">Manage your personal information.</p>

                <div className={cardCls}>
                  <div className="flex items-center gap-4 mb-5">
                    <div className="w-16 h-16 rounded-full bg-accent flex items-center justify-center text-2xl font-semibold text-white flex-shrink-0 overflow-hidden">
                      {avatarUrl ? (
                        <img src={avatarUrl} alt="" className="w-full h-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none' }} />
                      ) : (
                        initial
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-ink mb-1">Avatar</p>
                      <input
                        value={avatarUrl}
                        onChange={(e) => setAvatarUrl(e.target.value)}
                        placeholder="https://example.com/your-photo.jpg"
                        className="w-full px-3 py-2 rounded-lg border border-line bg-panel2 text-ink text-sm outline-none focus:border-accent transition"
                      />
                      <p className="text-xs text-mute mt-1">Paste an image URL. Direct file upload isn't built yet.</p>
                    </div>
                  </div>

                  <div className={rowCls}>
                    <p className="text-sm font-medium text-ink">Full name</p>
                    <input value={fullName} onChange={(e) => setFullName(e.target.value)} className={inputCls} placeholder="Your full name" />
                  </div>

                  <div className={rowCls}>
                    <div>
                      <p className="text-sm font-medium text-ink">Username</p>
                      <p className="text-xs text-mute">Your public handle on FixIt.</p>
                    </div>
                    <input value={username} onChange={(e) => setUsername(e.target.value)} className={inputCls} placeholder="username" />
                  </div>

                  <div className={rowCls}>
                    <div>
                      <p className="text-sm font-medium text-ink">Email address</p>
                      <p className="text-xs text-mute">Used for login and notifications.</p>
                    </div>
                    <input value={email} readOnly className={`${inputCls} opacity-60 cursor-not-allowed`} />
                  </div>
                </div>

                <div className={cardCls}>
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-ink">Password</p>
                    <button
                      onClick={() => { setShowPasswordSection((v) => !v); setPasswordMsg(null) }}
                      className={ghostBtnCls}
                    >
                      {showPasswordSection ? 'Cancel' : 'Change password'}
                    </button>
                  </div>
                  {showPasswordSection && (
                    <div className="mt-4 space-y-3">
                      {(['Old password', 'New password', 'Retype new password'] as const).map((ph, i) => (
                        <input
                          key={ph}
                          type="password"
                          placeholder={ph}
                          value={[oldPassword, newPassword, retypePassword][i]}
                          onChange={(e) => [setOldPassword, setNewPassword, setRetypePassword][i](e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-line bg-panel2 text-ink text-sm outline-none focus:border-accent transition"
                        />
                      ))}
                      {passwordMsg && <p className={`text-xs ${passwordMsg.ok ? 'text-ok' : 'text-err'}`}>{passwordMsg.text}</p>}
                      <button
                        onClick={handleChangePassword}
                        disabled={isSavingPw || !oldPassword || !newPassword || !retypePassword}
                        className={primaryBtnCls}
                      >
                        {isSavingPw ? 'Saving…' : 'Update password'}
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  <button onClick={handleSaveAccount} disabled={isSaving} className={primaryBtnCls}>
                    {isSaving ? 'Saving…' : 'Save changes'}
                  </button>
                  {saveMsg && <p className="text-xs text-mute">{saveMsg}</p>}
                </div>
              </div>
            )}

            {/* ── APPEARANCE ── */}
            {activeTab === 'appearance' && (
              <div>
                <h3 className="text-2xl font-bold mb-1 text-ink font-display">Appearance</h3>
                <p className="text-sm mb-6 text-mute">Customize how FixIt looks for you.</p>

                <div className={cardCls}>
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between py-4 border-b border-line">
                    <div>
                      <p className="text-sm font-medium text-ink">Theme</p>
                      <p className="text-xs text-mute">System follows your device automatically.</p>
                    </div>
                    <div className="flex rounded-lg overflow-hidden border border-line flex-shrink-0 self-start sm:self-auto">
                      {THEME_CHOICES.map(({ value, label, icon: Icon }) => (
                        <button
                          key={value}
                          onClick={() => setTheme(value)}
                          className={`flex items-center gap-1.5 px-3 py-1.5 text-sm whitespace-nowrap transition ${theme === value ? 'bg-accent text-white' : 'text-mute hover:text-ink'}`}
                        >
                          <Icon size={14} /> {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className={rowCls}>
                    <div>
                      <p className="text-sm font-medium text-ink">Accent color</p>
                      <p className="text-xs text-mute">Used for buttons and highlights throughout the app.</p>
                    </div>
                    <div className="flex gap-2">
                      {(Object.keys(ACCENT_HEX) as AccentColor[]).map((id) => (
                        <button
                          key={id}
                          onClick={() => setAccent(id)}
                          style={{ background: ACCENT_HEX[id].base }}
                          className={`w-8 h-8 rounded-full transition ${accent === id ? 'ring-2 ring-offset-2 ring-offset-panel ring-ink' : 'opacity-70 hover:opacity-100'}`}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <div className={cardCls}>
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium text-ink">Density</p>
                        <ComingSoonTag />
                      </div>
                      <p className="text-xs text-mute">Controls the spacing of UI elements. Not wired up yet — picking an option has no effect.</p>
                    </div>
                    <select className={`${selectCls} opacity-60 cursor-not-allowed`} defaultValue="comfortable" disabled>
                      <option value="compact">Compact</option>
                      <option value="comfortable">Comfortable</option>
                      <option value="spacious">Spacious</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* ── NOTIFICATIONS ── */}
            {activeTab === 'notifications' && (
              <div>
                <h3 className="text-2xl font-bold mb-1 text-ink font-display">Notifications</h3>
                <p className="text-sm mb-4 text-mute">Control what FixIt sends you.</p>

                <NotWiredBanner text="FixIt doesn't send any notifications yet — there's no email or push system behind this. These toggles are a preview of what's planned; nothing here is saved or acted on." />

                <div className={cardCls}>
                  {(
                    [
                      { key: 'sessionReminders', label: 'Session reminders', sub: "Get reminded if you haven't started a session today." },
                      { key: 'weeklyDigest', label: 'Weekly digest', sub: 'A summary of your progress every Monday.' },
                      { key: 'streakAlerts', label: 'Streak alerts', sub: 'Notify me before my streak is about to break.' },
                      { key: 'productUpdates', label: 'Product updates', sub: 'New features, improvements, and announcements.' },
                      { key: 'emailNotifications', label: 'Email notifications', sub: 'Receive all notifications via email as well.' },
                    ] as { key: keyof typeof notifs; label: string; sub: string }[]
                  ).map(({ key, label, sub }) => (
                    <div key={key} className={rowCls}>
                      <div>
                        <p className="text-sm font-medium text-ink">{label}</p>
                        <p className="text-xs text-mute">{sub}</p>
                      </div>
                      <Toggle on={notifs[key]} onChange={(v) => setNotifs((prev) => ({ ...prev, [key]: v }))} />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ── EDITOR ── */}
            {activeTab === 'editor' && (
              <div>
                <h3 className="text-2xl font-bold mb-1 text-ink font-display">Editor</h3>
                <p className="text-sm mb-6 text-mute">Configure the code editor experience. These settings apply directly to the Playground editor.</p>

                <div className={cardCls}>
                  <div className={rowCls}>
                    <p className="text-sm font-medium text-ink">Font family</p>
                    <select
                      className={selectCls}
                      value={editorDraft.fontFamily}
                      onChange={(e) => setEditorDraft((d) => ({ ...d, fontFamily: e.target.value }))}
                    >
                      {['JetBrains Mono', 'Fira Code', 'Consolas', 'Courier New', 'monospace'].map((f) => (
                        <option key={f} value={f}>{f}</option>
                      ))}
                    </select>
                  </div>

                  <div className={rowCls}>
                    <div>
                      <p className="text-sm font-medium text-ink">Font size</p>
                      <p className="text-xs text-mute">Editor font size in pixels.</p>
                    </div>
                    <select
                      className={selectCls}
                      value={editorDraft.fontSize}
                      onChange={(e) => setEditorDraft((d) => ({ ...d, fontSize: Number(e.target.value) }))}
                    >
                      {[11, 12, 13, 14, 15, 16, 18].map((s) => (
                        <option key={s} value={s}>{s}px</option>
                      ))}
                    </select>
                  </div>

                  <div className={rowCls}>
                    <p className="text-sm font-medium text-ink">Tab size</p>
                    <select
                      className={selectCls}
                      value={editorDraft.tabSize}
                      onChange={(e) => setEditorDraft((d) => ({ ...d, tabSize: Number(e.target.value) }))}
                    >
                      <option value={2}>2 spaces</option>
                      <option value={4}>4 spaces</option>
                      <option value={8}>8 spaces</option>
                    </select>
                  </div>

                  <div className={rowCls}>
                    <div>
                      <p className="text-sm font-medium text-ink">Line numbers</p>
                      <p className="text-xs text-mute">Show line numbers in the editor gutter.</p>
                    </div>
                    <Toggle on={editorDraft.lineNumbers} onChange={(v) => setEditorDraft((d) => ({ ...d, lineNumbers: v }))} />
                  </div>

                  <div className={rowCls}>
                    <div>
                      <p className="text-sm font-medium text-ink">Word wrap</p>
                      <p className="text-xs text-mute">Wrap long lines instead of scrolling horizontally.</p>
                    </div>
                    <Toggle on={editorDraft.wordWrap} onChange={(v) => setEditorDraft((d) => ({ ...d, wordWrap: v }))} />
                  </div>

                  <div className={rowCls}>
                    <div>
                      <p className="text-sm font-medium text-ink">Minimap</p>
                      <p className="text-xs text-mute">Show a minimap overview on the right side.</p>
                    </div>
                    <Toggle on={editorDraft.minimap} onChange={(v) => setEditorDraft((d) => ({ ...d, minimap: v }))} />
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <button onClick={handleSaveEditor} className={primaryBtnCls}>
                    Save changes
                  </button>
                  {editorSaved && <p className="text-xs text-mute">Saved — editor updated.</p>}
                </div>
              </div>
            )}

            {/* ── PRIVACY ── */}
            {activeTab === 'privacy' && (
              <div>
                <h3 className="text-2xl font-bold mb-1 text-ink font-display">Privacy</h3>
                <p className="text-sm mb-4 text-mute">Manage your data and visibility settings.</p>

                <NotWiredBanner text="FixIt has no public profiles or analytics pipeline yet, so these toggles are a preview — switching them doesn't change anything today." />

                <div className={cardCls}>
                  {(
                    [
                      { key: 'publicProfile', label: 'Public profile', sub: 'Allow others to view your profile and stats.' },
                      { key: 'shareActivity', label: 'Share activity', sub: 'Include your sessions in anonymous usage analytics.' },
                      { key: 'usageAnalytics', label: 'Usage analytics', sub: 'Help improve FixIt by sending crash reports and usage data.' },
                    ] as { key: keyof typeof privacy; label: string; sub: string }[]
                  ).map(({ key, label, sub }) => (
                    <div key={key} className={rowCls}>
                      <div>
                        <p className="text-sm font-medium text-ink">{label}</p>
                        <p className="text-xs text-mute">{sub}</p>
                      </div>
                      <Toggle on={privacy[key]} onChange={(v) => setPrivacy((prev) => ({ ...prev, [key]: v }))} />
                    </div>
                  ))}
                </div>

                <div className={cardCls}>
                  <p className="text-sm font-semibold mb-1 text-ink">Export my data</p>
                  <p className="text-xs mb-3 text-mute">Download a copy of your sessions and account info.</p>
                  <button className={`${ghostBtnCls} opacity-50 cursor-not-allowed`} disabled>
                    Export my data <span className="ml-1 text-[10px] text-mute">(coming soon)</span>
                  </button>
                </div>

                <div className="rounded-2xl border border-err/30 bg-panel p-6">
                  <p className="text-sm font-semibold mb-1 text-ink">Danger zone</p>
                  <p className="text-xs mb-4 text-mute">
                    Permanently deletes every session, sandbox and quiz attempt, and your sign-in itself. This cannot be undone.
                  </p>
                  {!showDeleteConfirm ? (
                    <button
                      onClick={() => { setShowDeleteConfirm(true); setDeleteConfirmText(''); setDeleteError(null) }}
                      className="text-sm px-4 py-2 rounded-lg border border-err/40 text-err hover:bg-err/10 transition"
                    >
                      Delete account
                    </button>
                  ) : (
                    <div className="space-y-3">
                      <p className="text-sm text-ink">
                        Type <span className="font-mono font-bold">DELETE</span> to confirm. There is no way back from this.
                      </p>
                      <input
                        value={deleteConfirmText}
                        onChange={(e) => setDeleteConfirmText(e.target.value)}
                        placeholder="DELETE"
                        className="w-full px-3 py-2 rounded-lg border border-err/40 bg-panel2 text-ink text-sm outline-none focus:border-err transition font-mono"
                      />
                      {deleteError && <p className="text-xs text-err">{deleteError}</p>}
                      <div className="flex items-center gap-3">
                        <button
                          onClick={handleDeleteAccount}
                          disabled={deleteConfirmText !== 'DELETE' || isDeleting}
                          className="text-sm px-4 py-2 rounded-lg bg-err text-white font-semibold disabled:opacity-50 hover:brightness-110 transition"
                        >
                          {isDeleting ? 'Deleting…' : 'Permanently delete my account'}
                        </button>
                        <button
                          onClick={() => setShowDeleteConfirm(false)}
                          disabled={isDeleting}
                          className={ghostBtnCls}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ── BILLING ── */}
            {activeTab === 'billing' && (
              <div>
                <h3 className="text-2xl font-bold mb-1 text-ink font-display">Billing</h3>
                <p className="text-sm mb-4 text-mute">Manage your plan and payment details.</p>

                <NotWiredBanner text="FixIt is free for everyone right now — there's no payment processing behind this tab. What's below is a preview of planned plans; none of the buttons do anything yet." />

                {/* Current plan */}
                <div className="rounded-xl border border-line bg-panel2 p-4 mb-5 flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-sm font-semibold text-ink">Free plan</span>
                      <span className="text-xs bg-accent/15 text-accent px-2 py-0.5 rounded-full font-medium">Active</span>
                    </div>
                    <p className="text-xs text-mute">Unlimited sessions · Community support · Core features</p>
                  </div>
                  <button disabled className="bg-accent text-white px-4 py-1.5 rounded-lg text-sm font-semibold opacity-50 cursor-not-allowed">
                    Upgrade
                  </button>
                </div>

                {/* Plan cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
                  {[
                    { name: 'Pro', price: '$12', features: ['Unlimited sessions', 'AI hints', 'Priority support', 'Export history'] },
                    { name: 'Team', price: '$29', features: ['Everything in Pro', '5 seats', 'Shared sessions', 'Admin dashboard'] },
                  ].map((plan) => (
                    <div key={plan.name} className="rounded-xl border border-line bg-panel2 p-4 opacity-70">
                      <div className="flex items-baseline justify-between mb-3">
                        <span className="text-xl font-bold text-ink">{plan.price}<span className="text-xs font-normal text-mute">/mo</span></span>
                        <span className="text-sm font-semibold text-ink">{plan.name}</span>
                      </div>
                      <ul className="space-y-1.5">
                        {plan.features.map((f) => (
                          <li key={f} className="flex items-center gap-2 text-xs text-mute">
                            <span className="text-ok">✓</span>{f}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>

                <div className={cardCls}>
                  <div className={rowCls}>
                    <div>
                      <p className="text-sm font-medium text-ink">Payment method</p>
                      <p className="text-xs text-mute">No payment method on file.</p>
                    </div>
                    <button disabled className={`${ghostBtnCls} opacity-50 cursor-not-allowed`}>
                      Add card
                    </button>
                  </div>

                  <div className={rowCls}>
                    <div>
                      <p className="text-sm font-medium text-ink">Billing email</p>
                      <p className="text-xs text-mute">Invoices will be sent here, once billing exists.</p>
                    </div>
                    <input
                      disabled
                      defaultValue={email}
                      className="w-56 px-3 py-2 rounded-lg border border-line bg-panel2 text-ink text-sm outline-none opacity-60 cursor-not-allowed"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  )
}

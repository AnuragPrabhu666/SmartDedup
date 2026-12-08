import { useEffect, useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, Folder, Upload, Copy, PieChart, History, Files,
  Blocks, Trash2, FileText, Bell, User, Settings, Database, CircleUser, LogOut,
} from 'lucide-react'
import { apiFetch, logout } from '../api'

const sections = [
  {
    title: null,
    items: [{ to: '/', label: 'Dashboard', icon: LayoutDashboard }],
  },
  {
    title: 'WORKSPACE',
    items: [
      { to: '/files', label: 'File Manager', icon: Folder },
      { to: '/upload', label: 'Upload Files', icon: Upload },
      { to: '/dedup', label: 'Deduplication Center', icon: Copy },
      { to: '/analytics', label: 'Storage Analytics', icon: PieChart },
    ],
  },
  {
    title: 'ANALYSIS',
    items: [
      { to: '/history', label: 'Scan History', icon: History },
      { to: '/duplicates', label: 'Duplicate Explorer', icon: Files },
      { to: '/blocks', label: 'Block Explorer', icon: Blocks },
      { to: '/cleanup', label: 'Cleanup Center', icon: Trash2 },
      { to: '/reports', label: 'Reports', icon: FileText },
    ],
  },
  {
    title: 'ACCOUNT',
    items: [
      { to: '/notifications', label: 'Notifications', icon: Bell },
      { to: '/profile', label: 'Profile', icon: User },
      { to: '/settings', label: 'Settings', icon: Settings },
    ],
  },
]

function Sidebar() {
  const navigate = useNavigate()
  const [user, setUser] = useState(null)
  const [logoutError, setLogoutError] = useState('')
  const [loggingOut, setLoggingOut] = useState(false)

  useEffect(() => {
    async function loadUser() {
      const { ok, status, data } = await apiFetch('/auth/me/')
      if (ok) {
        setUser(data)
      } else if (status === 401) {
        // token is missing, invalid or expired
        logout()
        navigate('/login')
      }
    }
    loadUser()
  }, [navigate])

  async function handleLogout() {
    if (!user?.is_trial) {
      logout()
      navigate('/login')
      return
    }

    setLogoutError('')
    setLoggingOut(true)
    const response = await apiFetch('/auth/logout/', { method: 'POST' })
    setLoggingOut(false)
    if (!response.ok) {
      setLogoutError(
        response.data?.detail || 'Could not log out. Please try again while connected.',
      )
      return
    }
    logout()
    navigate('/login')
  }

  return (
    <aside className="w-64 shrink-0 bg-card border-r border-line min-h-screen flex flex-col p-4">
      <div className="flex items-center gap-2 text-lg font-semibold px-2 mb-4">
        <Database className="text-brand" size={22} />
        SmartDedup
      </div>

      <nav className="flex-1">
        {sections.map((section, index) => (
          <div key={index} className="mb-3">
            {section.title && (
              <div className="text-xs tracking-wider text-muted px-2 mb-1">
                {section.title}
              </div>
            )}
            {section.items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2 rounded-xl text-sm mb-0.5 ${
                    isActive
                      ? 'bg-brand-tint text-brand font-medium'
                      : 'text-muted hover:bg-page'
                  }`
                }
              >
                <item.icon size={18} />
                {item.label}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      <div className="border-t border-line pt-4 px-2">
        <div className="flex items-center gap-3">
          <CircleUser size={28} className="text-muted" />
          <div>
            <div className="text-sm font-medium">
              {user ? user.username : 'Loading...'}
            </div>
            <div className="text-xs text-muted">
              {user ? (user.is_trial ? 'Free Trial' : user.role === 'admin' ? 'Admin' : 'Standard User') : ''}
            </div>
          </div>
        </div>
        {logoutError && (
          <p role="alert" className="text-xs text-red-700 mt-2">{logoutError}</p>
        )}
        <button
          onClick={handleLogout}
          disabled={loggingOut || !user}
          className="mt-3 w-full flex items-center justify-center gap-2 border border-line rounded-xl py-2 text-sm text-muted hover:bg-page"
        >
          <LogOut size={16} />
          {loggingOut ? 'Logging out...' : 'Log out'}
        </button>
      </div>
    </aside>
  )
}

export default Sidebar
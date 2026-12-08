import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { RotateCcw, Save, Trash2 } from 'lucide-react'
import { apiFetch, logout } from '../api'

const STORAGE_KEY = 'smartdedup-settings'

const defaults = {
  theme: 'light',
  sizeUnit: 'binary',
  scanNotifications: true,
  uploadNotifications: true,
  compactRows: false,
}

function readSettings() {
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') }
  } catch {
    return defaults
  }
}

function applySettings(settings) {
  const dark =
    settings.theme === 'dark' ||
    (settings.theme === 'system' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches)

  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  document.documentElement.dataset.compact = settings.compactRows ? 'true' : 'false'
}

function Settings() {
  const navigate = useNavigate()
  const [settings, setSettings] = useState(readSettings)
  const [saved, setSaved] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deletePassword, setDeletePassword] = useState('')
  const [deleteConfirmation, setDeleteConfirmation] = useState('')
  const [deleteError, setDeleteError] = useState('')
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    applySettings(settings)
  }, [])

  function updateSetting(key, value) {
    setSettings((current) => ({ ...current, [key]: value }))
    setSaved(false)
  }

  function saveSettings() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
    applySettings(settings)
    setSaved(true)
  }

  function resetSettings() {
    setSettings(defaults)
    localStorage.removeItem(STORAGE_KEY)
    applySettings(defaults)
    setSaved(false)
  }

  async function deleteAccount(event) {
    event.preventDefault()
    setDeleteError('')
    setDeleting(true)

    const response = await apiFetch('/auth/delete-account/', {
      method: 'POST',
      body: {
        current_password: deletePassword,
        confirmation: deleteConfirmation,
      },
    })

    setDeleting(false)
    if (!response.ok) {
      setDeleteError(Object.values(response.data || {}).flat().join(' ') || 'Account deletion failed.')
      return
    }

    logout()
    navigate('/login', {
      replace: true,
      state: { message: 'Your account and its data have been deleted.' },
    })
  }

  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-semibold">Settings</h1>
      <p className="text-muted mt-1 mb-6">Configure SmartDedup preferences for this browser</p>

      <div className="bg-card border border-line rounded-2xl p-5 mb-4">
        <h2 className="font-medium mb-4">Appearance</h2>

        <label className="block text-sm mb-1">Theme</label>
        <select
          value={settings.theme}
          onChange={(event) => updateSetting('theme', event.target.value)}
          className="w-full border border-line rounded-xl px-3 py-2 text-sm bg-card outline-none mb-4"
        >
          <option value="light">Light</option>
          <option value="dark">Dark</option>
          <option value="system">Use system preference</option>
        </select>

        <label className="flex items-center justify-between gap-4 text-sm">
          <span>
            <span className="block font-medium">Compact rows</span>
            <span className="block text-xs text-muted">Reduce spacing in file and scan lists</span>
          </span>
          <input
            type="checkbox"
            checked={settings.compactRows}
            onChange={(event) => updateSetting('compactRows', event.target.checked)}
          />
        </label>
      </div>

      <div className="bg-card border border-line rounded-2xl p-5 mb-4">
        <h2 className="font-medium mb-4">Storage display</h2>

        <label className="block text-sm mb-1">Size units</label>
        <select
          value={settings.sizeUnit}
          onChange={(event) => updateSetting('sizeUnit', event.target.value)}
          className="w-full border border-line rounded-xl px-3 py-2 text-sm bg-card outline-none"
        >
          <option value="binary">Binary (KB, MB, GB)</option>
          <option value="decimal">Decimal (kB, MB, GB)</option>
        </select>
      </div>

      <div className="bg-card border border-line rounded-2xl p-5 mb-4">
        <h2 className="font-medium mb-4">Notifications</h2>

        <label className="flex items-center justify-between gap-4 text-sm mb-4">
          <span>
            <span className="block font-medium">Scan notifications</span>
            <span className="block text-xs text-muted">Show updates when scans finish or fail</span>
          </span>
          <input
            type="checkbox"
            checked={settings.scanNotifications}
            onChange={(event) => updateSetting('scanNotifications', event.target.checked)}
          />
        </label>

        <label className="flex items-center justify-between gap-4 text-sm">
          <span>
            <span className="block font-medium">Upload notifications</span>
            <span className="block text-xs text-muted">Show updates for newly uploaded files</span>
          </span>
          <input
            type="checkbox"
            checked={settings.uploadNotifications}
            onChange={(event) => updateSetting('uploadNotifications', event.target.checked)}
          />
        </label>
      </div>

      <div className="flex items-center gap-3">
        <button
          onClick={saveSettings}
          className="flex items-center gap-2 bg-brand text-white rounded-xl px-5 py-2 text-sm font-medium"
        >
          <Save size={16} />
          Save settings
        </button>
        <button
          onClick={resetSettings}
          className="flex items-center gap-2 border border-line rounded-xl px-4 py-2 text-sm font-medium hover:bg-page"
        >
          <RotateCcw size={16} />
          Reset
        </button>
        {saved && <span className="text-sm text-green-700">Settings saved.</span>}
      </div>

      <section className="bg-card border border-red-200 rounded-2xl p-5 mt-8">
        <h2 className="font-medium text-red-700">Danger zone</h2>
        <p className="text-sm text-muted mt-1 mb-4">
          Permanently deleting your account will delete your uploaded files, scan history, and
          stored chunks. This action cannot be undone.
        </p>

        {!deleteOpen ? (
          <button
            type="button"
            onClick={() => setDeleteOpen(true)}
            className="flex items-center gap-2 border border-red-300 text-red-700 rounded-xl px-4 py-2 text-sm font-medium hover:bg-red-50"
          >
            <Trash2 size={16} />
            Delete account
          </button>
        ) : (
          <form onSubmit={deleteAccount} className="max-w-md">
            {deleteError && (
              <p role="alert" className="bg-red-50 text-red-700 text-sm rounded-xl px-3 py-2 mb-4">
                {deleteError}
              </p>
            )}
            <label htmlFor="delete-account-password" className="block text-sm mb-1">
              Current password
            </label>
            <input
              id="delete-account-password"
              type="password"
              autoComplete="current-password"
              value={deletePassword}
              onChange={(event) => setDeletePassword(event.target.value)}
              className="w-full border border-line rounded-xl px-3 py-2 mb-4 outline-none focus:border-red-500 bg-card"
              required
            />
            <label htmlFor="delete-account-confirmation" className="block text-sm mb-1">
              Type DELETE to confirm
            </label>
            <input
              id="delete-account-confirmation"
              value={deleteConfirmation}
              onChange={(event) => setDeleteConfirmation(event.target.value)}
              className="w-full border border-line rounded-xl px-3 py-2 mb-4 outline-none focus:border-red-500 bg-card"
              required
            />
            <p className="text-xs text-muted -mt-2 mb-4">
              Enter DELETE in uppercase. If the confirmation or password is incorrect, the form
              will show an error and your account will not be deleted.
            </p>
            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={deleting}
                className="flex items-center gap-2 bg-red-600 text-white rounded-xl px-4 py-2 text-sm font-medium disabled:opacity-60"
              >
                <Trash2 size={16} />
                {deleting ? 'Deleting account...' : 'Permanently delete account'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setDeleteOpen(false)
                  setDeleteError('')
                }}
                className="border border-line rounded-xl px-4 py-2 text-sm font-medium hover:bg-page"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  )
}

export default Settings

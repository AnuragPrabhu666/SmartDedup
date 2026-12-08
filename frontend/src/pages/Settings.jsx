import { useEffect, useState } from 'react'
import { RotateCcw, Save } from 'lucide-react'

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
  const [settings, setSettings] = useState(readSettings)
  const [saved, setSaved] = useState(false)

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
    </div>
  )
}

export default Settings

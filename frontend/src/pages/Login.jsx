import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Database } from 'lucide-react'
import { apiFetch, saveTokens } from '../api'

function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [trialLoading, setTrialLoading] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setLoading(true)

    const { ok, data } = await apiFetch('/auth/login/', {
      method: 'POST',
      body: { username, password },
      auth: false,
    })

    setLoading(false)
    if (!ok) {
      setError(data?.detail || 'Login failed')
      return
    }

    saveTokens(data.access, data.refresh)
    navigate('/')
  }

  async function handleFreeTrial() {
    setError('')
    setTrialLoading(true)

    const { ok, data } = await apiFetch('/auth/free-trial/', {
      method: 'POST',
      auth: false,
    })

    setTrialLoading(false)
    if (!ok) {
      setError(data?.detail || 'Could not start a free trial. Please try again.')
      return
    }

    saveTokens(data.access, data.refresh)
    navigate('/')
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="bg-card border border-line rounded-2xl shadow-sm p-8 w-full max-w-sm"
      >
        <div className="flex items-center gap-2 text-xl font-semibold mb-1">
          <Database className="text-brand" size={24} />
          SmartDedup
        </div>
        <p className="text-muted text-sm mb-6">Log in to your account</p>

        {location.state?.message && (
          <div role="status" className="bg-green-50 text-green-700 text-sm rounded-xl px-3 py-2 mb-4">
            {location.state.message}
          </div>
        )}
        {error && (
          <div role="alert" className="bg-red-50 text-red-700 text-sm rounded-xl px-3 py-2 mb-4">
            {error}
          </div>
        )}

        <label className="block text-sm mb-1">Username</label>
        <input
          className="w-full border border-line rounded-xl px-3 py-2 mb-4 outline-none focus:border-brand"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          required
        />

        <label className="block text-sm mb-1">Password</label>
        <input
          type="password"
          className="w-full border border-line rounded-xl px-3 py-2 mb-6 outline-none focus:border-brand"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />

        <div className="-mt-4 mb-5 text-right">
          <Link to="/forgot-password" className="text-sm text-brand font-medium">
            Forgot password?
          </Link>
        </div>

        <button
          type="submit"
          disabled={loading || trialLoading}
          className="w-full bg-brand text-white rounded-xl py-2 font-medium disabled:opacity-60"
        >
          {loading ? 'Logging in...' : 'Log in'}
        </button>

        <div className="flex items-center gap-3 my-4 text-xs text-muted">
          <span className="h-px flex-1 bg-line" />
          or
          <span className="h-px flex-1 bg-line" />
        </div>
        <button
          type="button"
          onClick={handleFreeTrial}
          disabled={loading || trialLoading}
          className="w-full border border-brand text-brand rounded-xl py-2 font-medium hover:bg-brand-tint disabled:opacity-60"
        >
          {trialLoading ? 'Starting free trial...' : 'Try free'}
        </button>
        <p className="text-xs text-muted mt-2 text-center">
          Trial files and data are deleted when you log out.
        </p>

        <p className="text-sm text-muted mt-4 text-center">
          No account?{' '}
          <Link to="/register" className="text-brand font-medium">
            Register
          </Link>
        </p>
      </form>
    </div>
  )
}

export default Login
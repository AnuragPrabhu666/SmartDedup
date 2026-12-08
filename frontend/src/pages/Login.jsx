import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Database } from 'lucide-react'
import { apiFetch, saveTokens } from '../api'

function Login() {
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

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

        {error && (
          <div className="bg-red-50 text-red-700 text-sm rounded-xl px-3 py-2 mb-4">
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

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-brand text-white rounded-xl py-2 font-medium disabled:opacity-60"
        >
          {loading ? 'Logging in...' : 'Log in'}
        </button>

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
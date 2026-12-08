import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Database } from 'lucide-react'
import { apiFetch } from '../api'

function Register() {
  const navigate = useNavigate()
  const [form, setForm] = useState({
    username: '',
    email: '',
    password: '',
    confirm_password: '',
  })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  function handleChange(event) {
    setForm({ ...form, [event.target.name]: event.target.value })
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setLoading(true)

    const { ok, data } = await apiFetch('/auth/register/', {
      method: 'POST',
      body: form,
      auth: false,
    })

    setLoading(false)
    if (!ok) {
      // Django sends errors like { username: ["..."], password: ["..."] }
      setError(Object.values(data || {}).flat().join(' ') || 'Registration failed')
      return
    }

    navigate('/login')
  }

  const inputClass =
    'w-full border border-line rounded-xl px-3 py-2 mb-4 outline-none focus:border-brand'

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
        <p className="text-muted text-sm mb-6">Create your account</p>

        {error && (
          <div role="alert" className="bg-red-50 text-red-700 text-sm rounded-xl px-3 py-2 mb-4">
            {error}
          </div>
        )}

        <label className="block text-sm mb-1">Username</label>
        <input name="username" className={inputClass} value={form.username} onChange={handleChange} required />

        <label className="block text-sm mb-1">Email</label>
        <input name="email" type="email" className={inputClass} value={form.email} onChange={handleChange} required />

        <label className="block text-sm mb-1">Password</label>
        <input
          name="password"
          type="password"
          minLength={8}
          aria-describedby="password-requirements"
          className={inputClass}
          value={form.password}
          onChange={handleChange}
          required
        />
        <p id="password-requirements" className="-mt-3 mb-4 text-xs text-muted">
          Use at least 8 characters containing at least 1 number and 1 special character.
        </p>

        <label className="block text-sm mb-1">Confirm password</label>
        <input name="confirm_password" type="password" className={inputClass} value={form.confirm_password} onChange={handleChange} required />

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-brand text-white rounded-xl py-2 font-medium mt-2 disabled:opacity-60"
        >
          {loading ? 'Creating account...' : 'Register'}
        </button>

        <p className="text-sm text-muted mt-4 text-center">
          Already registered?{' '}
          <Link to="/login" className="text-brand font-medium">
            Log in
          </Link>
        </p>
      </form>
    </div>
  )
}

export default Register
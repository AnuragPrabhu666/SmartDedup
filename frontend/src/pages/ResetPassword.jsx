import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Database } from 'lucide-react'
import { apiFetch } from '../api'

function ResetPassword() {
  const navigate = useNavigate()
  const { uid, token } = useParams()
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setLoading(true)

    const { ok, data } = await apiFetch('/auth/password-reset/confirm/', {
      method: 'POST',
      body: {
        uid,
        token,
        new_password: newPassword,
        confirm_password: confirmPassword,
      },
      auth: false,
    })

    setLoading(false)
    if (!ok) {
      setError(Object.values(data || {}).flat().join(' ') || 'Could not reset password.')
      return
    }

    navigate('/login', { state: { message: data.detail } })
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
        <h1 className="text-muted text-sm mb-6">Choose a new password</h1>

        {error && (
          <div role="alert" className="bg-red-50 text-red-700 text-sm rounded-xl px-3 py-2 mb-4">
            {error}
          </div>
        )}

        <label htmlFor="new-password" className="block text-sm mb-1">New password</label>
        <input
          id="new-password"
          type="password"
          autoComplete="new-password"
          className="w-full border border-line rounded-xl px-3 py-2 mb-4 outline-none focus:border-brand"
          value={newPassword}
          onChange={(event) => setNewPassword(event.target.value)}
          required
        />

        <label htmlFor="confirm-password" className="block text-sm mb-1">Confirm password</label>
        <input
          id="confirm-password"
          type="password"
          autoComplete="new-password"
          className="w-full border border-line rounded-xl px-3 py-2 mb-5 outline-none focus:border-brand"
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          required
        />

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-brand text-white rounded-xl py-2 font-medium disabled:opacity-60"
        >
          {loading ? 'Updating password...' : 'Set new password'}
        </button>

        <p className="text-sm text-muted mt-4 text-center">
          <Link to="/login" className="text-brand font-medium">Back to log in</Link>
        </p>
      </form>
    </div>
  )
}

export default ResetPassword

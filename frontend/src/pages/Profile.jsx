import { useEffect, useState } from 'react'
import { apiFetch } from '../api'
import { formatDate } from '../utils'

// Django sends errors like { email: ["..."] }, so turn them into one sentence
function errorText(data) {
  const text = Object.values(data || {}).flat().join(' ')
  return text || 'Something went wrong.'
}

function Message({ message }) {
  if (!message) return null
  const style =
    message.type === 'error' ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-700'
  return <div className={`rounded-xl px-4 py-2 text-sm mt-3 ${style}`}>{message.text}</div>
}

function Profile() {
  const [user, setUser] = useState(null)
  const [email, setEmail] = useState('')
  const [emailMessage, setEmailMessage] = useState(null)
  const [savingEmail, setSavingEmail] = useState(false)

  const [passwords, setPasswords] = useState({
    old_password: '',
    new_password: '',
    confirm_password: '',
  })
  const [passwordMessage, setPasswordMessage] = useState(null)
  const [savingPassword, setSavingPassword] = useState(false)

  useEffect(() => {
    async function load() {
      const res = await apiFetch('/auth/me/')
      if (res.ok) {
        setUser(res.data)
        setEmail(res.data.email)
      }
    }
    load()
  }, [])

  async function handleEmail(event) {
    event.preventDefault()
    setSavingEmail(true)
    setEmailMessage(null)

    const res = await apiFetch('/auth/me/', { method: 'PATCH', body: { email } })

    setSavingEmail(false)
    if (res.ok) {
      setUser(res.data)
      setEmail(res.data.email)
      setEmailMessage({ type: 'success', text: 'Email updated.' })
    } else {
      setEmailMessage({ type: 'error', text: errorText(res.data) })
    }
  }

  function handlePasswordChange(event) {
    setPasswords({ ...passwords, [event.target.name]: event.target.value })
  }

  async function handlePassword(event) {
    event.preventDefault()
    setSavingPassword(true)
    setPasswordMessage(null)

    const res = await apiFetch('/auth/change-password/', {
      method: 'POST',
      body: passwords,
    })

    setSavingPassword(false)
    if (res.ok) {
      setPasswords({ old_password: '', new_password: '', confirm_password: '' })
      setPasswordMessage({ type: 'success', text: 'Password changed.' })
    } else {
      setPasswordMessage({ type: 'error', text: errorText(res.data) })
    }
  }

  if (!user) return <div className="text-muted">Loading...</div>

  const inputClass =
    'w-full border border-line rounded-xl px-3 py-2 mb-4 outline-none focus:border-brand bg-card'

  return (
    <div className="max-w-xl">
      <h1 className="text-2xl font-semibold">Profile</h1>
      <p className="text-muted mt-1 mb-6">Your account details</p>

      <div className="bg-card border border-line rounded-2xl p-5 grid gap-2 text-sm">
        <div className="flex justify-between">
          <span className="text-muted">Username</span>
          <span className="font-medium">{user.username}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted">Role</span>
          <span className="font-medium">{user.role === 'admin' ? 'Admin' : 'Standard User'}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted">Member since</span>
          <span className="font-medium">{formatDate(user.date_joined)}</span>
        </div>
      </div>

      <form onSubmit={handleEmail} className="bg-card border border-line rounded-2xl p-5 mt-4">
        <h2 className="font-medium mb-3">Email address</h2>
        <input
          type="email"
          className={inputClass}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <button
          type="submit"
          disabled={savingEmail || email === user.email}
          className="bg-brand text-white rounded-xl px-5 py-2 text-sm font-medium disabled:opacity-60"
        >
          {savingEmail ? 'Saving...' : 'Save email'}
        </button>
        <Message message={emailMessage} />
      </form>

      <form onSubmit={handlePassword} className="bg-card border border-line rounded-2xl p-5 mt-4">
        <h2 className="font-medium mb-3">Change password</h2>

        <label className="block text-sm mb-1">Current password</label>
        <input
          type="password"
          name="old_password"
          className={inputClass}
          value={passwords.old_password}
          onChange={handlePasswordChange}
          required
        />

        <label className="block text-sm mb-1">New password</label>
        <input
          type="password"
          name="new_password"
          className={inputClass}
          value={passwords.new_password}
          onChange={handlePasswordChange}
          required
        />

        <label className="block text-sm mb-1">Confirm new password</label>
        <input
          type="password"
          name="confirm_password"
          className={inputClass}
          value={passwords.confirm_password}
          onChange={handlePasswordChange}
          required
        />

        <button
          type="submit"
          disabled={savingPassword}
          className="bg-brand text-white rounded-xl px-5 py-2 text-sm font-medium disabled:opacity-60"
        >
          {savingPassword ? 'Changing...' : 'Change password'}
        </button>
        <Message message={passwordMessage} />
      </form>
    </div>
  )
}

export default Profile
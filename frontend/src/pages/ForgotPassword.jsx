import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Database } from 'lucide-react'
import { apiFetch } from '../api'

function responseError(data, fallback) {
  return Object.values(data || {}).flat().join(' ') || fallback
}

function ForgotPassword() {
  const navigate = useNavigate()
  const [step, setStep] = useState('email')
  const [email, setEmail] = useState('')
  const [otp, setOtp] = useState('')
  const [resetToken, setResetToken] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleRequestCode(event) {
    event.preventDefault()
    setError('')
    setLoading(true)

    const { ok, data } = await apiFetch('/auth/password-reset/', {
      method: 'POST',
      body: { email },
      auth: false,
    })

    setLoading(false)
    if (!ok) {
      setError(data?.detail || 'Could not request a verification code.')
      return
    }

    setStep('otp')
  }

  async function handleVerifyCode(event) {
    event.preventDefault()
    setError('')
    setLoading(true)

    const { ok, data } = await apiFetch('/auth/password-reset/verify-otp/', {
      method: 'POST',
      body: { email, otp },
      auth: false,
    })

    setLoading(false)
    if (!ok) {
      setError(data?.detail || 'Could not verify the code.')
      return
    }

    setResetToken(data.reset_token)
    setStep('password')
  }

  async function handleResetPassword(event) {
    event.preventDefault()
    setError('')
    setLoading(true)

    const { ok, data } = await apiFetch('/auth/password-reset/complete/', {
      method: 'POST',
      body: {
        reset_token: resetToken,
        new_password: newPassword,
        confirm_password: confirmPassword,
      },
      auth: false,
    })

    setLoading(false)
    if (!ok) {
      setError(responseError(data, 'Could not reset the password.'))
      return
    }

    navigate('/login', { state: { message: data.detail } })
  }

  const title = step === 'email'
    ? 'Reset your password'
    : step === 'otp'
      ? 'Verify your email'
      : 'Choose a new password'

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <form
        onSubmit={
          step === 'email'
            ? handleRequestCode
            : step === 'otp'
              ? handleVerifyCode
              : handleResetPassword
        }
        className="bg-card border border-line rounded-2xl shadow-sm p-8 w-full max-w-sm"
      >
        <div className="flex items-center gap-2 text-xl font-semibold mb-1">
          <Database className="text-brand" size={24} />
          SmartDedup
        </div>
        <h1 className="text-muted text-sm mb-6">{title}</h1>

        {error && (
          <div role="alert" className="bg-red-50 text-red-700 text-sm rounded-xl px-3 py-2 mb-4">
            {error}
          </div>
        )}

        {step === 'email' && (
          <>
            <p className="text-sm text-muted mb-4">
              Enter the email address linked to your SmartDedup account. We’ll send a 6-digit
              verification code to that inbox.
            </p>
            <label htmlFor="reset-email" className="block text-sm mb-1">Email</label>
            <input
              id="reset-email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              className="w-full border border-line rounded-xl px-3 py-2 mb-5 outline-none focus:border-brand"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-brand text-white rounded-xl py-2 font-medium disabled:opacity-60"
            >
              {loading ? 'Sending...' : 'Send verification code'}
            </button>
          </>
        )}

        {step === 'otp' && (
          <>
            <p role="status" className="text-sm text-muted mb-4">
              If an account exists for <strong>{email}</strong>, a 6-digit code has been sent.
              In local development, check the Django terminal.
            </p>
            <label htmlFor="reset-otp" className="block text-sm mb-1">Verification code</label>
            <input
              id="reset-otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              className="w-full border border-line rounded-xl px-3 py-2 mb-5 outline-none focus:border-brand"
              value={otp}
              onChange={(event) => setOtp(event.target.value.replace(/\D/g, ''))}
              required
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-brand text-white rounded-xl py-2 font-medium disabled:opacity-60"
            >
              {loading ? 'Verifying...' : 'Verify code'}
            </button>
            <button
              type="button"
              onClick={() => {
                setStep('email')
                setOtp('')
                setError('')
              }}
              className="w-full text-brand text-sm font-medium mt-3"
            >
              Use a different email
            </button>
          </>
        )}

        {step === 'password' && (
          <>
            <label htmlFor="reset-new-password" className="block text-sm mb-1">New password</label>
            <input
              id="reset-new-password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              className="w-full border border-line rounded-xl px-3 py-2 mb-2 outline-none focus:border-brand"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              required
            />
            <p className="text-xs text-muted mb-4">
              Use at least 8 characters containing at least 1 number and 1 special character.
            </p>
            <label htmlFor="reset-confirm-password" className="block text-sm mb-1">
              Confirm new password
            </label>
            <input
              id="reset-confirm-password"
              type="password"
              autoComplete="new-password"
              minLength={8}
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
          </>
        )}

        <p className="text-sm text-muted mt-4 text-center">
          <Link to="/login" className="text-brand font-medium">Back to log in</Link>
        </p>
      </form>
    </div>
  )
}

export default ForgotPassword

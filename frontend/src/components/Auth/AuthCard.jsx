import { useCallback, useEffect, useState } from 'react'
import { GOOGLE_CLIENT_ID } from '../../config/env'
import { requestAuth } from '../../services/authApi'

const initialForm = { name: '', email: '', password: '', currency: 'RUPEES' }

const AuthCard = ({ session, onSessionSave, onSignOut }) => {
  const [mode, setMode] = useState('login')
  const [form, setForm] = useState(initialForm)
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const isSignup = mode === 'signup'

  const handleGoogleAuth = useCallback(async (credential) => {
    setLoading(true)
    setMessage('')

    try {
      const data = await requestAuth('/auth/google', { credential, currency: form.currency })
      onSessionSave(data)
      setMessage(`Signed in with Google as ${data.user.email}.`)
    } catch (error) {
      setMessage(error.message)
    } finally {
      setLoading(false)
    }
  }, [form.currency, onSessionSave])

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID || !window.google || session) return

    const container = document.getElementById('google-signin')
    if (container) container.innerHTML = ''

    window.google.accounts.id.initialize({
      client_id: GOOGLE_CLIENT_ID,
      callback: ({ credential }) => handleGoogleAuth(credential),
    })

    window.google.accounts.id.renderButton(container, {
      theme: 'outline',
      size: 'large',
      shape: 'pill',
      width: 320,
      text: isSignup ? 'signup_with' : 'signin_with',
    })
  }, [handleGoogleAuth, isSignup, session])

  const updateField = (field) => (event) => {
    setForm((currentForm) => ({ ...currentForm, [field]: event.target.value }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setLoading(true)
    setMessage('')

    try {
      const data = await requestAuth(isSignup ? '/auth/register' : '/auth/login', form)
      onSessionSave(data)
      setMessage(`Welcome ${data.user.name}! Your account is ready.`)
    } catch (error) {
      setMessage(error.message)
    } finally {
      setLoading(false)
    }
  }

  const handleSignOut = () => {
    onSignOut()
    setMessage('Signed out successfully.')
  }

  return (
    <form className="auth-card" onSubmit={handleSubmit}>
      <p className="eyebrow">Secure access</p>
      <h2>{session ? 'You are signed in' : isSignup ? 'Create your account' : 'Welcome back'}</h2>

      {session ? (
        <div className="profile-card">
          {session.user.picture ? <img src={session.user.picture} alt="Profile" /> : <div className="avatar">{session.user.name?.[0] || 'U'}</div>}
          <div><b>{session.user.name}</b><p>{session.user.email}</p></div>
          <button className="ghost-btn" type="button" onClick={handleSignOut}>Sign out</button>
        </div>
      ) : (
        <>
          <div className="mode-toggle" role="tablist" aria-label="Authentication mode">
            <button type="button" className={!isSignup ? 'active' : ''} onClick={() => setMode('login')}>Login</button>
            <button type="button" className={isSignup ? 'active' : ''} onClick={() => setMode('signup')}>Sign up</button>
          </div>

          {isSignup && <label>Full name<input value={form.name} onChange={updateField('name')} placeholder="Alex Morgan" /></label>}
          <label>Email<input type="email" value={form.email} onChange={updateField('email')} placeholder="you@example.com" /></label>
          <label>Password<input type="password" value={form.password} onChange={updateField('password')} placeholder="••••••••" /></label>
          <label>Currency<select value={form.currency} onChange={updateField('currency')}><option>RUPEES</option><option>USD</option><option>EUR</option><option>GBP</option></select></label>

          <button className="primary-btn full" type="submit" disabled={loading}>{loading ? 'Please wait…' : isSignup ? 'Create account' : 'Login'}</button>
          <div className="divider"><span>or</span></div>
          {GOOGLE_CLIENT_ID ? <div id="google-signin" /> : <p className="config-note">Set VITE_GOOGLE_CLIENT_ID to enable Google sign-in.</p>}
        </>
      )}

      {message && <p className="message">{message}</p>}
    </form>
  )
}

export default AuthCard

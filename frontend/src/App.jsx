import { useCallback, useEffect, useMemo, useState } from 'react'
import './App.css'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api'
const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID

const demoTransactions = [
  { label: 'Groceries', amount: -84, color: '#f97316' },
  { label: 'Salary', amount: 4200, color: '#22c55e' },
  { label: 'Transport', amount: -42, color: '#06b6d4' },
]

function App() {
  const [mode, setMode] = useState('login')
  const [form, setForm] = useState({ name: '', email: '', password: '', currency: 'RUPEES' })
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const [session, setSession] = useState(() => {
    const saved = localStorage.getItem('expense-session')
    return saved ? JSON.parse(saved) : null
  })

  const isSignup = mode === 'signup'

  const totals = useMemo(() => {
    const income = demoTransactions.filter((item) => item.amount > 0).reduce((sum, item) => sum + item.amount, 0)
    const expenses = demoTransactions.filter((item) => item.amount < 0).reduce((sum, item) => sum + Math.abs(item.amount), 0)
    return { income, expenses, balance: income - expenses }
  }, [])

  const request = async (path, body) => {
    const response = await fetch(`${API_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })

    const data = await response.json()
    if (!response.ok) throw new Error(data.message || 'Something went wrong')
    return data
  }

  const saveSession = (data) => {
    setSession(data)
    localStorage.setItem('expense-session', JSON.stringify(data))
  }

  const handleGoogleAuth = useCallback(async (credential) => {
    setLoading(true)
    setMessage('')

    try {
      const data = await request('/auth/google', { credential, currency: form.currency })
      saveSession(data)
      setMessage(`Signed in with Google as ${data.user.email}.`)
    } catch (error) {
      setMessage(error.message)
    } finally {
      setLoading(false)
    }
  }, [form.currency])

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID || !window.google) return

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
  }, [handleGoogleAuth, isSignup])

  const handleSubmit = async (event) => {
    event.preventDefault()
    setLoading(true)
    setMessage('')

    try {
      const data = await request(isSignup ? '/auth/register' : '/auth/login', form)
      saveSession(data)
      setMessage(`Welcome ${data.user.name}! Your account is ready.`)
    } catch (error) {
      setMessage(error.message)
    } finally {
      setLoading(false)
    }
  }

  const signOut = () => {
    localStorage.removeItem('expense-session')
    setSession(null)
    setMessage('Signed out successfully.')
  }

  return (
    <main className="app-shell">
      <section className="hero-panel">
        <nav className="topbar">
          <div className="brand"><span>₹</span> SpendWise AI</div>
          <a href="#auth" className="nav-link">Get started</a>
        </nav>

        <div className="hero-grid">
          <div className="hero-copy">
            <p className="eyebrow">AI powered expense clarity</p>
            <h1>Track money, spot patterns, and stay ahead of every budget.</h1>
            <p className="subcopy">
              A polished React frontend for personal finance workflows with secure email login,
              signup, Google authentication, and API-ready authorization tokens.
            </p>
            <div className="hero-actions">
              <a href="#auth" className="primary-btn">Start tracking</a>
              <button className="ghost-btn" type="button">View insights</button>
            </div>
          </div>

          <div className="dashboard-card" aria-label="Expense dashboard preview">
            <div className="card-header">
              <div>
                <span className="muted">Available balance</span>
                <strong>${totals.balance.toLocaleString()}</strong>
              </div>
              <span className="status-pill">Live</span>
            </div>
            <div className="chart-bars">
              {[62, 88, 46, 74, 54, 92, 68].map((height, index) => (
                <span key={height + index} style={{ height: `${height}%` }} />
              ))}
            </div>
            <div className="stats-row">
              <div><small>Income</small><b>${totals.income}</b></div>
              <div><small>Spent</small><b>${totals.expenses}</b></div>
              <div><small>Saved</small><b>31%</b></div>
            </div>
            <div className="transactions">
              {demoTransactions.map((item) => (
                <div className="transaction" key={item.label}>
                  <span style={{ background: item.color }} />
                  <p>{item.label}</p>
                  <b>{item.amount > 0 ? '+' : '-'}${Math.abs(item.amount)}</b>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="auth-section" id="auth">
        <div className="feature-stack">
          <div className="feature-card"><b>Smart categorization</b><p>Default income and expense groups are created automatically.</p></div>
          <div className="feature-card"><b>Protected API access</b><p>Your backend returns a JWT for authorized dashboard requests.</p></div>
          <div className="feature-card"><b>Google ready</b><p>Use Google Identity Services with your configured OAuth client ID.</p></div>
        </div>

        <form className="auth-card" onSubmit={handleSubmit}>
          <p className="eyebrow">Secure access</p>
          <h2>{session ? 'You are signed in' : isSignup ? 'Create your account' : 'Welcome back'}</h2>

          {session ? (
            <div className="profile-card">
              {session.user.picture ? <img src={session.user.picture} alt="Profile" /> : <div className="avatar">{session.user.name?.[0] || 'U'}</div>}
              <div><b>{session.user.name}</b><p>{session.user.email}</p></div>
              <button className="ghost-btn" type="button" onClick={signOut}>Sign out</button>
            </div>
          ) : (
            <>
              <div className="mode-toggle" role="tablist" aria-label="Authentication mode">
                <button type="button" className={!isSignup ? 'active' : ''} onClick={() => setMode('login')}>Login</button>
                <button type="button" className={isSignup ? 'active' : ''} onClick={() => setMode('signup')}>Sign up</button>
              </div>

              {isSignup && <label>Full name<input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Alex Morgan" /></label>}
              <label>Email<input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="you@example.com" /></label>
              <label>Password<input type="password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} placeholder="••••••••" /></label>
              <label>Currency<select value={form.currency} onChange={(event) => setForm({ ...form, currency: event.target.value })}><option>RUPEES</option><option>USD</option><option>EUR</option><option>GBP</option></select></label>

              <button className="primary-btn full" type="submit" disabled={loading}>{loading ? 'Please wait…' : isSignup ? 'Create account' : 'Login'}</button>
              <div className="divider"><span>or</span></div>
              {GOOGLE_CLIENT_ID ? <div id="google-signin" /> : <p className="config-note">Set VITE_GOOGLE_CLIENT_ID to enable Google sign-in.</p>}
            </>
          )}

          {message && <p className="message">{message}</p>}
        </form>
      </section>
    </main>
  )
}

export default App

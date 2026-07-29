import { useState } from 'react'

const SESSION_KEY = 'expense-session'

export const useSession = () => {
  const [session, setSession] = useState(() => {
    const saved = localStorage.getItem(SESSION_KEY)
    return saved ? JSON.parse(saved) : null
  })

  const saveSession = (data) => {
    setSession(data)
    localStorage.setItem(SESSION_KEY, JSON.stringify(data))
  }

  const clearSession = () => {
    localStorage.removeItem(SESSION_KEY)
    setSession(null)
  }

  return { session, saveSession, clearSession }
}

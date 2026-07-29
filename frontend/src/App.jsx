import AuthCard from './components/Auth/AuthCard'
import FeatureStack from './components/Features/FeatureStack'
import Hero from './components/Hero/Hero'
import { useSession } from './hooks/useSession'
import './App.css'

function App() {
  const { session, saveSession, clearSession } = useSession()

  return (
    <main className="app-shell">
      <Hero />

      <section className="auth-section" id="auth">
        <FeatureStack />
        <AuthCard session={session} onSessionSave={saveSession} onSignOut={clearSession} />
      </section>
    </main>
  )
}

export default App

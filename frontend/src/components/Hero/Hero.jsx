import DashboardPreview from '../DashboardPreview/DashboardPreview'

const Hero = () => (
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

      <DashboardPreview />
    </div>
  </section>
)

export default Hero

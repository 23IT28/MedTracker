import { Link } from 'react-router-dom'
import { Search, Store, CircleCheckBig } from 'lucide-react'

const steps = [
  { icon: Search, title: 'Search Medicine', description: 'Enter medicine name to check nearby stock instantly.' },
  { icon: Store, title: 'Find Nearby Pharmacy', description: 'Compare pharmacy price, expiry, and availability.' },
  { icon: CircleCheckBig, title: 'Get Medicine Quickly', description: 'Choose best option and reach pharmacy fast.' }
]

export default function HomePage() {
  return (
    <>
      <section className="hero card">
        <div className="hero-copy">
          <p className="tag">Community Medicine Availability & Expiry Tracker</p>
          <h1>Find Medicines Near You Instantly</h1>
          <p>
            MedTrack connects patients and pharmacies in real-time for medicine availability, expiry visibility,
            and emergency SOS support.
          </p>
          <div className="row">
            <Link className="primary-btn" to="/search">
              Start Search
            </Link>
            <Link className="ghost-btn" to="/dashboard">
              Pharmacy Dashboard
            </Link>
          </div>
        </div>
        <div className="hero-illustration" aria-hidden="true">
          <div className="orb" />
          <div className="pulse-ring" />
        </div>
      </section>

      <section className="section-block">
        <h2>How MedTrack Works</h2>
        <div className="grid steps-grid">
          {steps.map((step) => (
            <article className="card step-card" key={step.title}>
              <step.icon size={24} />
              <h3>{step.title}</h3>
              <p>{step.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="section-block sos-highlight card">
        <h2>Emergency Support</h2>
        <p>Send an SOS request when medicine is urgently needed and notify nearby pharmacies immediately.</p>
        <Link className="sos-inline" to="/search">
          Open SOS Search
        </Link>
      </section>
    </>
  )
}

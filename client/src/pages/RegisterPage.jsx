import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../api'

export default function RegisterPage() {
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'patient',
    shopName: '',
    shopLocation: '',
    latitude: '',
    longitude: ''
  })
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()
  const isPharmacyOwner = form.role === 'pharmacy'

  const submit = async (event) => {
    event.preventDefault()
    setLoading(true)
    setMessage('')
    try {
      const payload = isPharmacyOwner
        ? form
        : {
            name: form.name,
            email: form.email,
            password: form.password,
            role: form.role
          }

      await api.register(payload)
      navigate('/login')
    } catch (error) {
      setMessage(error.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="auth-wrap card">
      <h1>Register</h1>
      <form className="auth-form" onSubmit={submit}>
        <input
          placeholder="Name"
          value={form.name}
          onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
          required
        />
        <input
          type="email"
          placeholder="Email"
          value={form.email}
          onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
          required
        />
        <input
          type="password"
          placeholder="Password"
          value={form.password}
          onChange={(e) => setForm((prev) => ({ ...prev, password: e.target.value }))}
          required
        />
        <select value={form.role} onChange={(e) => setForm((prev) => ({ ...prev, role: e.target.value }))}>
          <option value="patient">Patient</option>
          <option value="pharmacy">Pharmacy Owner</option>
        </select>
        {isPharmacyOwner ? (
          <>
            <input
              placeholder="Medical shop name"
              value={form.shopName}
              onChange={(e) => setForm((prev) => ({ ...prev, shopName: e.target.value }))}
              required
            />
            <input
              placeholder="Shop location"
              value={form.shopLocation}
              onChange={(e) => setForm((prev) => ({ ...prev, shopLocation: e.target.value }))}
              required
            />
            <input
              type="number"
              step="any"
              placeholder="Latitude (optional)"
              value={form.latitude}
              onChange={(e) => setForm((prev) => ({ ...prev, latitude: e.target.value }))}
            />
            <input
              type="number"
              step="any"
              placeholder="Longitude (optional)"
              value={form.longitude}
              onChange={(e) => setForm((prev) => ({ ...prev, longitude: e.target.value }))}
            />
          </>
        ) : null}
        <button className="primary-btn" type="submit" disabled={loading}>
          {loading ? 'Creating account...' : 'Register'}
        </button>
      </form>
      {message ? <p className="form-message">{message}</p> : null}
    </section>
  )
}

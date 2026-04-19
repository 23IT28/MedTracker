import { useEffect, useMemo, useState } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { api } from '../api'

function buildShopQuery(medicine) {
  if (!medicine) return ''
  return encodeURIComponent(`${medicine.pharmacyName} ${medicine.location}`)
}

function buildDirectionsUrl(medicine) {
  return `https://www.google.com/maps/search/?api=1&query=${buildShopQuery(medicine)}`
}

function slugifyPart(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
}

function buildSubstitutionGroup({ activeIngredient, dosage, name }) {
  const base = slugifyPart(activeIngredient) || slugifyPart(name)
  const strength = slugifyPart(dosage)
  return [base, strength].filter(Boolean).join('_')
}

export default function DashboardPage() {
  const [dashboard, setDashboard] = useState({ medicines: [], sosRequests: [], relayRequests: [], profile: null })
  const [alerts, setAlerts] = useState([])
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState({
    name: '',
    stock: '',
    expiryDate: '',
    price: '',
    activeIngredient: '',
    dosage: '',
    isGeneric: 'false',
    substitutionGroup: ''
  })
  const [message, setMessage] = useState('')
  const [editingId, setEditingId] = useState(null)
  const [showAdvancedFields, setShowAdvancedFields] = useState(false)
  const user = JSON.parse(localStorage.getItem('medtrack_user') || 'null')
  const isPharmacyOwner = user?.role === 'pharmacy'

  const loadData = async () => {
    setLoading(true)
    try {
      if (isPharmacyOwner) {
        const [dash, expiry] = await Promise.all([api.getDashboard(), api.getExpiryAlerts()])
        setDashboard(dash)
        setAlerts(expiry.items)
      } else {
        const [medicines, sos, expiry, relays] = await Promise.all([
          api.getMedicines(),
          api.getSOSRequests(),
          api.getExpiryAlerts(),
          api.getRelayRequests()
        ])
        setDashboard({
          medicines: medicines.items,
          sosRequests: sos.items,
          relayRequests: relays.items,
          profile: user
        })
        setAlerts(expiry.items)
      }
    } catch (error) {
      setMessage(error.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  const inventoryCount = useMemo(() => dashboard.medicines.length, [dashboard.medicines])

  const addMedicine = async (event) => {
    event.preventDefault()
    setMessage('')
    try {
      await api.addMedicine({
        name: form.name,
        stock: Number(form.stock),
        expiryDate: form.expiryDate,
        price: Number(form.price),
        activeIngredient: form.activeIngredient,
        dosage: form.dosage,
        isGeneric: form.isGeneric === 'true',
        substitutionGroup: form.substitutionGroup || buildSubstitutionGroup(form)
      })
      setForm({
        name: '',
        stock: '',
        expiryDate: '',
        price: '',
        activeIngredient: '',
        dosage: '',
        isGeneric: 'false',
        substitutionGroup: ''
      })
      setShowAdvancedFields(false)
      await loadData()
      setMessage('Medicine added successfully.')
    } catch (error) {
      setMessage(error.message)
    }
  }

  const updateStock = async (id, currentStock) => {
    try {
      await api.updateStock(id, { stock: currentStock + 10 })
      await loadData()
    } catch (error) {
      setMessage(error.message)
    }
  }

  const startEdit = (item) => {
    setEditingId(item.id)
    setShowAdvancedFields(true)
    setForm({
      name: item.name,
      stock: String(item.stock),
      expiryDate: item.expiryDate,
      price: String(item.price),
      activeIngredient: item.activeIngredient || '',
      dosage: item.dosage || '',
      isGeneric: String(Boolean(item.isGeneric)),
      substitutionGroup: item.substitutionGroup || ''
    })
  }

  const saveEdit = async (event) => {
    event.preventDefault()
    if (!editingId) return
    setMessage('')
    try {
      await api.updateStock(editingId, {
        stock: Number(form.stock),
        expiryDate: form.expiryDate,
        price: Number(form.price),
        activeIngredient: form.activeIngredient,
        dosage: form.dosage,
        isGeneric: form.isGeneric === 'true',
        substitutionGroup: form.substitutionGroup || buildSubstitutionGroup(form)
      })
      setEditingId(null)
      setForm({
        name: '',
        stock: '',
        expiryDate: '',
        price: '',
        activeIngredient: '',
        dosage: '',
        isGeneric: 'false',
        substitutionGroup: ''
      })
      setShowAdvancedFields(false)
      await loadData()
      setMessage('Medicine updated successfully.')
    } catch (error) {
      setMessage(error.message)
    }
  }

  const deleteMedicine = async (id) => {
    try {
      await api.deleteMedicine(id)
      await loadData()
      setMessage('Medicine deleted successfully.')
    } catch (error) {
      setMessage(error.message)
    }
  }

  const confirmHandover = async (relayId) => {
    try {
      await api.confirmRelayHandover(relayId)
      await loadData()
      setMessage('Relay handover confirmed.')
    } catch (error) {
      setMessage(error.message)
    }
  }

  return (
    <section>
      <h1>{isPharmacyOwner ? 'Pharmacy Dashboard' : 'Patient Dashboard'}</h1>

      <div className="grid stats-grid">
        <article className="card">
          <h3>Inventory Count</h3>
          <p className="stat-num">{inventoryCount}</p>
        </article>
        <article className="card">
          <h3>Expiry Alerts</h3>
          <p className="stat-num">{alerts.length}</p>
        </article>
        <article className="card">
          <h3>SOS Requests</h3>
          <p className="stat-num">{dashboard.sosRequests.length}</p>
        </article>
        <article className="card">
          <h3>MRN Requests</h3>
          <p className="stat-num">{dashboard.relayRequests.length}</p>
        </article>
      </div>

      {isPharmacyOwner && dashboard.profile ? (
        <article className="card">
          <h3>{dashboard.profile.shopName || dashboard.profile.name}</h3>
          <p>{dashboard.profile.shopLocation || 'Location not set'}</p>
        </article>
      ) : null}

      <div className="dashboard-layout">
        <div className="card auth-form">
          <h2>{editingId ? 'Edit Medicine' : 'Add Medicine'}</h2>
          {isPharmacyOwner ? (
            <form className="auth-form" onSubmit={editingId ? saveEdit : addMedicine}>
              <input
                placeholder="Medicine name"
                value={form.name}
                onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                required
                disabled={Boolean(editingId)}
              />
              <input
                placeholder="Dosage"
                value={form.dosage}
                onChange={(e) => setForm((prev) => ({ ...prev, dosage: e.target.value }))}
              />
              <select value={form.isGeneric} onChange={(e) => setForm((prev) => ({ ...prev, isGeneric: e.target.value }))}>
                <option value="false">Branded</option>
                <option value="true">Generic</option>
              </select>
              <button className="ghost-btn advanced-toggle" type="button" onClick={() => setShowAdvancedFields((prev) => !prev)}>
                {showAdvancedFields ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                {showAdvancedFields ? 'Hide Advanced Fields' : 'Show Advanced Fields'}
              </button>
              {showAdvancedFields ? (
                <>
                  <input
                    placeholder="Active ingredient (salt)"
                    value={form.activeIngredient}
                    onChange={(e) => setForm((prev) => ({ ...prev, activeIngredient: e.target.value }))}
                  />
                  <input
                    placeholder="Substitution group"
                    value={form.substitutionGroup}
                    onChange={(e) => setForm((prev) => ({ ...prev, substitutionGroup: e.target.value }))}
                  />
                  <p className="subtle-note">
                    If left blank, substitution group will be generated automatically from active ingredient or medicine name plus dosage.
                  </p>
                </>
              ) : null}
              <input
                type="number"
                placeholder="Stock quantity"
                value={form.stock}
                onChange={(e) => setForm((prev) => ({ ...prev, stock: e.target.value }))}
                required
              />
              <input
                type="date"
                value={form.expiryDate}
                onChange={(e) => setForm((prev) => ({ ...prev, expiryDate: e.target.value }))}
                required
              />
              <input
                type="number"
                placeholder="Price"
                value={form.price}
                onChange={(e) => setForm((prev) => ({ ...prev, price: e.target.value }))}
                required
              />
              <button className="primary-btn" type="submit">
                {editingId ? 'Save Changes' : 'Add Medicine'}
              </button>
              {editingId ? (
                <button
                  className="ghost-btn"
                  type="button"
                  onClick={() => {
                    setEditingId(null)
                    setForm({
                      name: '',
                      stock: '',
                      expiryDate: '',
                      price: '',
                      activeIngredient: '',
                      dosage: '',
                      isGeneric: 'false',
                      substitutionGroup: ''
                    })
                    setShowAdvancedFields(false)
                  }}
                >
                  Cancel Edit
                </button>
              ) : null}
            </form>
          ) : (
            <p className="form-message">Patient accounts have read-only access. Only pharmacy owners can add, edit, or delete medicines.</p>
          )}
        </div>

        <div className="card table-wrap">
          <h2>{isPharmacyOwner ? 'Inventory' : 'Available Medicines'}</h2>
          {loading ? (
            <p>Loading...</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Medicine</th>
                  <th>Type</th>
                  <th>Stock</th>
                  <th>Expiry</th>
                  <th>Price</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {dashboard.medicines.map((item) => (
                  <tr key={item.id}>
                    <td>{item.name}</td>
                    <td>{item.isGeneric ? 'Generic' : 'Brand'}</td>
                    <td>{item.stock}</td>
                    <td>{item.expiryDate}</td>
                    <td>{item.price}</td>
                    <td>
                      {isPharmacyOwner ? (
                        <>
                          <button className="ghost-btn" type="button" onClick={() => startEdit(item)}>
                            Edit
                          </button>
                          <button className="ghost-btn" type="button" onClick={() => updateStock(item.id, item.stock)}>
                            +10 Stock
                          </button>
                          <button className="ghost-btn" type="button" onClick={() => deleteMedicine(item.id)}>
                            Delete
                          </button>
                        </>
                      ) : (
                        <button
                          className="ghost-btn"
                          type="button"
                          onClick={() => window.open(buildDirectionsUrl(item), '_blank', 'noopener,noreferrer')}
                        >
                          View Location
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <div className="grid cards-grid">
        {alerts.map((item) => (
          <article className="card" key={`alert-${item.id}`}>
            <h3>{item.name}</h3>
            <p className="warn-chip">Near expiry: {item.expiryDate}</p>
          </article>
        ))}
      </div>

      {dashboard.relayRequests.length ? (
        <div className="card table-wrap">
          <h2>Medicine Relay Requests</h2>
          <table>
            <thead>
              <tr>
                <th>Medicine</th>
                <th>Patient</th>
                <th>Status</th>
                <th>Courier</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {dashboard.relayRequests.map((relay) => (
                <tr key={relay.id}>
                  <td>{relay.medicineName}</td>
                  <td>{relay.patientName}</td>
                  <td>{relay.status}</td>
                  <td>{relay.courierName || '-'}</td>
                  <td>
                    {isPharmacyOwner && relay.status === 'courier_assigned' ? (
                      <button className="primary-btn" type="button" onClick={() => confirmHandover(relay.id)}>
                        Confirm Handover
                      </button>
                    ) : (
                      '-'
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {dashboard.sosRequests.length ? (
        <div className="card table-wrap">
          <h2>SOS Requests</h2>
          <table>
            <thead>
              <tr>
                <th>Medicine</th>
                <th>Location</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {dashboard.sosRequests.map((sos) => (
                <tr key={sos.id}>
                  <td>{sos.medicineName}</td>
                  <td>{sos.location}</td>
                  <td>{sos.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {message ? <p className="form-message">{message}</p> : null}
    </section>
  )
}

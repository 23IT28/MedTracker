import { useEffect, useMemo, useState } from 'react'
import { ChevronDown, ChevronUp, Compass, MapPinned, Navigation } from 'lucide-react'
import SearchBar from '../components/SearchBar'
import MedicineCard from '../components/MedicineCard'
import LoadingSkeleton from '../components/LoadingSkeleton'
import SosButton from '../components/SosButton'
import { api } from '../api'

function buildShopQuery(medicine) {
  if (!medicine) return ''
  return encodeURIComponent(`${medicine.pharmacyName} ${medicine.location}`)
}

function buildMapUrl(medicine) {
  const query = buildShopQuery(medicine)
  return `https://www.google.com/maps/search/?api=1&query=${query}`
}

function buildDirectionsUrl(medicine, userLocation) {
  if (!medicine) return '#'
  const query = buildShopQuery(medicine)
  if (userLocation?.latitude && userLocation?.longitude) {
    return `https://www.google.com/maps/dir/?api=1&origin=${userLocation.latitude},${userLocation.longitude}&destination=${query}&travelmode=driving`
  }
  return `https://www.google.com/maps/search/?api=1&query=${query}`
}

function buildCourierMap(relay) {
  if (!relay?.courierLatitude || !relay?.courierLongitude) return ''
  return `https://maps.google.com/maps?q=${relay.courierLatitude},${relay.courierLongitude}&z=14&output=embed`
}

export default function SearchPage() {
  const [medicines, setMedicines] = useState([])
  const [loading, setLoading] = useState(false)
  const [sosLoading, setSosLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [selectedMedicine, setSelectedMedicine] = useState(null)
  const [userLocation, setUserLocation] = useState(null)
  const [locationStatus, setLocationStatus] = useState('')

  const [relayForm, setRelayForm] = useState({ medicineName: '', quantity: 1, maxPrice: '' })
  const [relayMessage, setRelayMessage] = useState('')
  const [relayLoading, setRelayLoading] = useState(false)
  const [activeRelay, setActiveRelay] = useState(null)
  const [isRelayOpen, setIsRelayOpen] = useState(false)

  const [genericBudget, setGenericBudget] = useState('')
  const [genericLoading, setGenericLoading] = useState(false)
  const [genericResult, setGenericResult] = useState(null)
  const [genericMessage, setGenericMessage] = useState('')

  const user = useMemo(() => JSON.parse(localStorage.getItem('medtrack_user') || 'null'), [])

  const runSearch = async (params = {}) => {
    setLoading(true)
    setMessage('')
    try {
      const data = await api.getMedicines({
        ...params,
        latitude: userLocation?.latitude,
        longitude: userLocation?.longitude
      })
      setMedicines(data.items)
      setSelectedMedicine(data.items[0] || null)
      if (!data.items.length) setMessage('No results. Try SOS for urgent need.')
    } catch (error) {
      setMessage(error.message)
    } finally {
      setLoading(false)
    }
  }

  const loadRelays = async () => {
    try {
      const data = await api.getRelayRequests()
      const latest = data.items.find((item) => item.status !== 'delivered' && item.status !== 'cancelled') || data.items[0]
      setActiveRelay(latest || null)
    } catch {
      setActiveRelay(null)
    }
  }

  useEffect(() => {
    runSearch({ location: 'Coimbatore' })
    loadRelays()
  }, [])

  const sendSOS = async () => {
    setSosLoading(true)
    setMessage('')
    try {
      const response = await api.createSOS({ medicineName: 'Critical Medicine', location: 'Coimbatore' })
      setMessage(response.message)
    } catch (error) {
      setMessage(error.message)
    } finally {
      setSosLoading(false)
    }
  }

  const requestLiveLocation = () => {
    if (!navigator.geolocation) {
      setLocationStatus('Live location is not supported in this browser.')
      return
    }

    setLocationStatus('Fetching your current location...')
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const coords = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude
        }
        setUserLocation(coords)
        setLocationStatus('Live location detected. Directions are ready.')
        await runSearch({ location: 'Coimbatore' })
      },
      () => {
        setLocationStatus('Location access was denied or unavailable.')
      },
      { enableHighAccuracy: true, timeout: 10000 }
    )
  }

  const openShopMap = (medicine) => {
    const mapUrl = buildMapUrl(medicine)
    if (mapUrl && typeof window !== 'undefined') {
      window.open(mapUrl, '_blank', 'noopener,noreferrer')
    }
  }

  const createRelay = async (event) => {
    event.preventDefault()
    setRelayLoading(true)
    setRelayMessage('')
    try {
      const payload = {
        medicineName: relayForm.medicineName || selectedMedicine?.name || '',
        requiredQuantity: Number(relayForm.quantity) || 1,
        patientLocation: userLocation ? `Lat ${userLocation.latitude.toFixed(4)}, Lng ${userLocation.longitude.toFixed(4)}` : 'Coimbatore',
        patientLatitude: userLocation?.latitude ?? 11.0168,
        patientLongitude: userLocation?.longitude ?? 76.9558,
        maxPrice: relayForm.maxPrice ? Number(relayForm.maxPrice) : undefined
      }
      const response = await api.createRelayRequest(payload)
      setActiveRelay(response.request)
      setIsRelayOpen(true)
      setRelayMessage('Relay created. Courier has been assigned.')
      await loadRelays()
    } catch (error) {
      setRelayMessage(error.message)
    } finally {
      setRelayLoading(false)
    }
  }

  const simulateRelay = async () => {
    if (!activeRelay) return
    try {
      const response = await api.simulateRelayStep(activeRelay.id)
      setActiveRelay(response.request)
    } catch (error) {
      setRelayMessage(error.message)
    }
  }

  const confirmReceipt = async () => {
    if (!activeRelay) return
    try {
      const response = await api.confirmRelayReceipt(activeRelay.id)
      setActiveRelay(response.request)
      setRelayMessage('Delivery confirmed. Thank you.')
    } catch (error) {
      setRelayMessage(error.message)
    }
  }

  const fetchGenericOptions = async () => {
    setGenericLoading(true)
    setGenericMessage('')
    try {
      const data = await api.getGenericOptions({
        medicineName: selectedMedicine?.name || relayForm.medicineName,
        maxPrice: genericBudget || undefined,
        latitude: userLocation?.latitude,
        longitude: userLocation?.longitude
      })
      setGenericResult(data)
      if (!data.alternatives.length) {
        setGenericMessage('No generic alternatives found for current filters.')
      }
    } catch (error) {
      setGenericResult(null)
      setGenericMessage(error.message)
    } finally {
      setGenericLoading(false)
    }
  }

  return (
    <section>
      <h1>Medicine Search</h1>
      <SearchBar onSearch={runSearch} loading={loading} />

      <div className="results-head">
        <h2>Nearby Pharmacies</h2>
        <SosButton onClick={sendSOS} loading={sosLoading} />
      </div>

      {message ? <p className="form-message">{message}</p> : null}
      {locationStatus ? <p className="form-message">{locationStatus}</p> : null}

      {selectedMedicine ? (
        <section className="card map-shell slide-up">
          <div className="row between">
            <div>
              <h2>Selected Pharmacy</h2>
              <p className="map-copy">
                {selectedMedicine.pharmacyName} at {selectedMedicine.location}
              </p>
            </div>
            <div className="row">
              <button className="ghost-btn" type="button" onClick={requestLiveLocation}>
                <Compass size={16} />
                Use My Location
              </button>
              <a
                className="primary-btn"
                href={buildDirectionsUrl(selectedMedicine, userLocation)}
                target="_blank"
                rel="noreferrer"
              >
                <Navigation size={16} />
                Open Directions
              </a>
              <button className="ghost-btn" type="button" onClick={() => openShopMap(selectedMedicine)}>
                <MapPinned size={16} />
                View On Map
              </button>
            </div>
          </div>

          <p className="map-meta">
            <MapPinned size={16} />
            Click "View On Map" to open {selectedMedicine.pharmacyName} in Google Maps.
          </p>
        </section>
      ) : null}

      <section className="card feature-panel">
        <div className="row between feature-header">
          <h2>Medicine Relay Network (MRN)</h2>
          {activeRelay ? (
            <button className="ghost-btn feature-toggle" type="button" onClick={() => setIsRelayOpen((prev) => !prev)}>
              {isRelayOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              {isRelayOpen ? 'Hide Details' : 'Show Details'}
            </button>
          ) : null}
        </div>
        <form className="feature-form" onSubmit={createRelay}>
          <input
            placeholder="Medicine name"
            value={relayForm.medicineName}
            onChange={(e) => setRelayForm((prev) => ({ ...prev, medicineName: e.target.value }))}
          />
          <input
            type="number"
            min="1"
            placeholder="Quantity"
            value={relayForm.quantity}
            onChange={(e) => setRelayForm((prev) => ({ ...prev, quantity: e.target.value }))}
          />
          <input
            type="number"
            min="0"
            placeholder="Max budget INR (optional)"
            value={relayForm.maxPrice}
            onChange={(e) => setRelayForm((prev) => ({ ...prev, maxPrice: e.target.value }))}
          />
          <button className="primary-btn" type="submit" disabled={relayLoading}>
            {relayLoading ? 'Assigning courier...' : 'Create Emergency Relay'}
          </button>
        </form>
        {relayMessage ? <p className="form-message">{relayMessage}</p> : null}

        {activeRelay && isRelayOpen ? (
          <div className="relay-wrap">
            <p>
              <strong>Status:</strong> {activeRelay.status}
            </p>
            <p>
              <strong>Courier:</strong> {activeRelay.courierName} ({activeRelay.courierPhone})
            </p>
            <p>
              <strong>Pickup:</strong> {activeRelay.pharmacyName}
            </p>
            {buildCourierMap(activeRelay) ? (
              <iframe title="Courier tracking map" src={buildCourierMap(activeRelay)} className="map-frame" loading="lazy" />
            ) : null}
            <div className="row">
              <button className="ghost-btn" type="button" onClick={simulateRelay}>
                Simulate Courier Move
              </button>
              {activeRelay.status === 'picked_up' ? (
                <button className="primary-btn" type="button" onClick={confirmReceipt}>
                  Confirm Receipt
                </button>
              ) : null}
            </div>
          </div>
        ) : null}
        {activeRelay && !isRelayOpen ? <p className="map-meta">Relay details are hidden. Click "Show Details" to view courier status and map.</p> : null}
      </section>

      <section className="card feature-panel">
        <h2>Smart Generic Substitution</h2>
        {!userLocation ? <p className="form-message">Enable location to see distance for generic alternatives.</p> : null}
        <div className="row">
          <input
            type="number"
            min="0"
            placeholder="Budget INR (optional)"
            value={genericBudget}
            onChange={(e) => setGenericBudget(e.target.value)}
          />
          <button className="primary-btn" type="button" onClick={fetchGenericOptions} disabled={genericLoading}>
            {genericLoading ? 'Comparing...' : 'Find Generic Alternatives'}
          </button>
        </div>
        {genericMessage ? <p className="form-message">{genericMessage}</p> : null}
        {genericResult ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Medicine</th>
                  <th>Type</th>
                  <th>Price</th>
                  <th>Savings</th>
                  <th>Distance (km)</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>{genericResult.referenceBrand.name}</td>
                  <td>Brand</td>
                  <td>{genericResult.referenceBrand.price}</td>
                  <td>-</td>
                  <td>{genericResult.referenceBrand.distanceKm ?? '-'}</td>
                </tr>
                {genericResult.alternatives.map((item) => (
                  <tr key={item.id}>
                    <td>{item.name}</td>
                    <td>Generic</td>
                    <td>{item.price}</td>
                    <td>
                      {item.savings} ({item.savingsPercent}%)
                    </td>
                    <td>{item.distanceKm ?? '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>

      {loading ? (
        <LoadingSkeleton count={4} />
      ) : (
        <div className="grid cards-grid">
          {medicines.map((medicine) => (
            <MedicineCard
              key={medicine.id}
              medicine={medicine}
              isSelected={selectedMedicine?.id === medicine.id}
              onSelect={setSelectedMedicine}
              onViewMap={openShopMap}
            />
          ))}
        </div>
      )}

      {!user ? <p className="form-message">Login as patient/pharmacy to unlock complete MRN verification workflow.</p> : null}
    </section>
  )
}

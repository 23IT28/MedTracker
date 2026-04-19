import { CalendarClock, IndianRupee, MapPin, Pill, Store } from 'lucide-react'

function stockClass(status) {
  const normalized = status.toLowerCase()
  if (normalized.includes('limited')) return 'badge warn'
  if (normalized.includes('out')) return 'badge danger'
  return 'badge ok'
}

export default function MedicineCard({ medicine, isSelected, onSelect, onViewMap }) {
  return (
    <article className={`card medicine-card slide-up ${isSelected ? 'selected-card' : ''}`}>
      <div className="row between">
        <h3>
          <Pill size={18} /> {medicine.name}
        </h3>
        <span className={stockClass(medicine.stockStatus)}>{medicine.stockStatus}</span>
      </div>
      <p>
        <Store size={16} /> {medicine.pharmacyName}
      </p>
      <p>
        <MapPin size={16} /> {medicine.location}
      </p>
      <p>
        <IndianRupee size={16} /> {medicine.price}
      </p>
      <p>
        <CalendarClock size={16} /> Expiry: {medicine.expiryDate}
      </p>
      <button
        className="ghost-btn"
        type="button"
        onClick={() => {
          onSelect(medicine)
          onViewMap?.(medicine)
        }}
      >
        View Shop On Map
      </button>
      {medicine.expiryWarning ? <span className="warn-chip">Near expiry</span> : null}
    </article>
  )
}

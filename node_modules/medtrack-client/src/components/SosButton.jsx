import { BellRing, Siren } from 'lucide-react'

export default function SosButton({ onClick, loading }) {
  return (
    <button className="sos-btn" type="button" onClick={onClick} disabled={loading}>
      <Siren size={20} />
      {loading ? 'Sending SOS...' : 'Emergency SOS'}
      <BellRing size={18} />
    </button>
  )
}

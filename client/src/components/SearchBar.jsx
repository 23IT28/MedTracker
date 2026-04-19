import { useMemo, useState } from 'react'
import { Search, MapPin, TriangleAlert } from 'lucide-react'

export default function SearchBar({ onSearch, loading }) {
  const suggestions = useMemo(
    () => ['Paracetamol', 'Amoxicillin', 'Cetirizine', 'Insulin', 'Metformin'],
    []
  )
  const [term, setTerm] = useState('')
  const [location, setLocation] = useState('Coimbatore')
  const [price, setPrice] = useState('')
  const [expiryDays, setExpiryDays] = useState('')

  const handleSubmit = (event) => {
    event.preventDefault()
    onSearch({
      q: term,
      location,
      maxPrice: price,
      expiryWithinDays: expiryDays
    })
  }

  return (
    <form className="search-panel card" onSubmit={handleSubmit}>
      <div className="center-search">
        <Search size={22} />
        <input
          list="medicine-suggestions"
          placeholder="Search medicine by name"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
        />
        <datalist id="medicine-suggestions">
          {suggestions.map((suggestion) => (
            <option key={suggestion} value={suggestion} />
          ))}
        </datalist>
      </div>

      <div className="filter-grid">
        <label className="input-wrap">
          <MapPin size={16} />
          <input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Location" />
        </label>
        <label className="input-wrap">
          <span>Max Price (INR)</span>
          <input type="number" min="0" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="120" />
        </label>
        <label className="input-wrap">
          <TriangleAlert size={16} />
          <input
            type="number"
            min="0"
            value={expiryDays}
            onChange={(e) => setExpiryDays(e.target.value)}
            placeholder="Expiry within days"
          />
        </label>
        <button className="primary-btn" type="submit" disabled={loading}>
          {loading ? 'Searching...' : 'Find Medicines'}
        </button>
      </div>
    </form>
  )
}

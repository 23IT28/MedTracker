const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:4000'

function getAuthHeaders() {
  const raw = localStorage.getItem('medtrack_user')
  if (!raw) return {}

  try {
    const user = JSON.parse(raw)
    if (user?.id) {
      return { 'x-user-id': String(user.id) }
    }
  } catch {
    return {}
  }

  return {}
}

async function request(path, options = {}) {
  const { headers = {}, ...rest } = options
  const response = await fetch(`${API_BASE}${path}`, {
    ...rest,
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders(), ...headers }
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({}))
    throw new Error(error.message || 'Something went wrong')
  }

  return response.json()
}

export const api = {
  login: (payload) => request('/api/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  register: (payload) => request('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  getMedicines: (params = {}) => {
    const query = new URLSearchParams(params)
    return request(`/api/medicines?${query.toString()}`)
  },
  getGenericOptions: (params = {}) => {
    const query = new URLSearchParams(params)
    return request(`/api/medicines/generic-options?${query.toString()}`)
  },
  createRelayRequest: (payload) => request('/api/mrn/requests', { method: 'POST', body: JSON.stringify(payload) }),
  getRelayRequests: () => request('/api/mrn/requests'),
  getRelayRequest: (id) => request(`/api/mrn/requests/${id}`),
  simulateRelayStep: (id) => request(`/api/mrn/requests/${id}/simulate-step`, { method: 'POST' }),
  confirmRelayHandover: (id) => request(`/api/mrn/requests/${id}/handover-confirm`, { method: 'PATCH' }),
  confirmRelayReceipt: (id) => request(`/api/mrn/requests/${id}/receipt-confirm`, { method: 'PATCH' }),
  getDashboard: () => request('/api/pharmacy/dashboard'),
  addMedicine: (payload) => request('/api/pharmacy/medicines', { method: 'POST', body: JSON.stringify(payload) }),
  updateStock: (id, payload) => request(`/api/pharmacy/medicines/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteMedicine: (id) => request(`/api/pharmacy/medicines/${id}`, { method: 'DELETE' }),
  getExpiryAlerts: () => request('/api/alerts/expiry'),
  createSOS: (payload) => request('/api/sos', { method: 'POST', body: JSON.stringify(payload) }),
  getSOSRequests: () => request('/api/sos')
}

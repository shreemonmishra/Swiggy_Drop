const request = async (path, options = {}) => {
  const token = localStorage.getItem('crumbly_token')
  const response = await fetch(`/api${path}`, {
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(options.headers || {}) },
    ...options
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const fallbackMsg =
      response.status >= 500 && !data.message
        ? 'Backend server is not reachable on port 4000. Start it with "npm run dev" in d:\\Swiggy\\Swiggy.'
        : 'Something went wrong'
    throw new Error(data.message || fallbackMsg)
  }
  return data
}

export const api = {
  getRestaurants: (params = '') => request(`/restaurants${params}`),
  getRestaurant: (id) => request(`/restaurants/${id}`),
  login: (body) => request('/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  register: (body) => request('/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  me: () => request('/auth/me'),
  createOrder: (body) => request('/orders', { method: 'POST', body: JSON.stringify(body) }),
  riderHandover: (id, body) => request(`/orders/${encodeURIComponent(id)}/rider-handover`, { method: 'POST', body: JSON.stringify(body) }),
  completePoolHandoff: (id, body) => request(`/orders/${encodeURIComponent(id)}/pool-handoff/complete`, { method: 'POST', body: JSON.stringify(body) }),
  getOrders: () => request('/orders'),
  getCoupons: () => request('/coupons'),
  validateCoupon: (body) => request('/coupons/validate', { method: 'POST', body: JSON.stringify(body) }),
  getCampusRestaurants: (params = '') => request(`/restaurants/campus${params}`),
  createGroupPlan: (body) => request('/group-plan', { method: 'POST', body: JSON.stringify(body) }),
  getFlexDrop: () => request('/flexdrop'),
  joinFlexDrop: (body) => request('/flexdrop', { method: 'POST', body: JSON.stringify(body) }),
  getPool: (params = '') => request(`/pool${params}`),
  joinPool: (body) => request('/pool/join-or-create', { method: 'POST', body: JSON.stringify(body) }),
  confirmCampusOrder: (body) => request('/confirm', { method: 'POST', body: JSON.stringify(body) }),
  getRelay: (params = '?block=Hostel%20Block%20C') => request(`/relay${params}`),
  relayAction: (body) => request('/relay', { method: 'POST', body: JSON.stringify(body) }),
  verifyNeighborPoolOrder: (body) => request('/relay', { method: 'POST', body: JSON.stringify({ ...body, action: 'VERIFY_NEIGHBOR_OTP' }) }),
  getDineout: (params = '') => request(`/dineout${params}`),
  bookDineout: (body) => request('/dineout/reservations', { method: 'POST', body: JSON.stringify(body) }),
  getInstamart: (params = '') => request(`/instamart${params}`),
  examSurvival: (body) => request('/exam-survival', { method: 'POST', body: JSON.stringify(body) }),
  generateAiCombo: (body) => request('/ai-combo/generate', { method: 'POST', body: JSON.stringify(body) }),
  campusAgent: (body) => request('/agent', { method: 'POST', body: JSON.stringify(body) })
}

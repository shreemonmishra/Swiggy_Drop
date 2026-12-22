const hostname = typeof window !== 'undefined' ? window.location.hostname : ''
const isLocalHost = hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '0.0.0.0'

export const DEMO_HINTS_ENABLED = isLocalHost || import.meta.env.VITE_DEMO_MODE === 'true'

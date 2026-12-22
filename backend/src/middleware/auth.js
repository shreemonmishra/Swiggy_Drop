import jwt from 'jsonwebtoken'

let warnedDevSecret = false

const secret = () => {
  const configured = process.env.JWT_SECRET?.trim()
  if (configured) return configured
  if (process.env.NODE_ENV === 'production') throw new Error('JWT_SECRET must be configured in production')
  if (!warnedDevSecret) {
    warnedDevSecret = true
    console.warn('[auth] JWT_SECRET is not set; using local development fallback secret. Set JWT_SECRET in backend/.env for real deployments.')
  }
  return 'crumbly-local-secret'
}
export function signUser(user) { return jwt.sign({ id: user.id, email: user.email, role: user.role || 'customer' }, secret(), { expiresIn: '7d' }) }
export function verifyUserToken(token) {
  if (!token) return null
  try { return jwt.verify(String(token), secret()) } catch { return null }
}

export function optionalAuth(req, _res, next) { const header = req.headers.authorization; if (header?.startsWith('Bearer ')) req.user = verifyUserToken(header.slice(7)); next() }
export function requireAuth(req, res, next) { optionalAuth(req, res, () => { if (!req.user) return res.status(401).json({ message: 'Please sign in to continue' }); next() }) }
export function requireRole(...roles) { return (req, res, next) => { if (!req.user || !roles.includes(req.user.role)) return res.status(403).json({ message: 'You do not have access to this resource' }); next() } }

import jwt from 'jsonwebtoken'

const secret = () => process.env.JWT_SECRET || 'crumbly-local-secret'
export function signUser(user) { return jwt.sign({ id: user.id, email: user.email, role: user.role || 'customer' }, secret(), { expiresIn: '7d' }) }
export function optionalAuth(req, _res, next) { const header = req.headers.authorization; if (header?.startsWith('Bearer ')) { try { req.user = jwt.verify(header.slice(7), secret()) } catch {} } next() }
export function requireAuth(req, res, next) { optionalAuth(req, res, () => { if (!req.user) return res.status(401).json({ message: 'Please sign in to continue' }); next() }) }
export function requireRole(...roles) { return (req, res, next) => { if (!req.user || !roles.includes(req.user.role)) return res.status(403).json({ message: 'You do not have access to this resource' }); next() } }

import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { users } from '../utils/seedData.js'
import { cleanEmail, requiredFields } from '../utils/validation.js'
import { requireAuth, signUser } from '../middleware/auth.js'

const router = Router()
router.post('/register', async (req, res) => { const missing = requiredFields(req.body, ['name', 'email', 'password']); if (missing.length) return res.status(400).json({ message: `Missing: ${missing.join(', ')}` }); const email = cleanEmail(req.body.email); if (users.some((u) => u.email === email)) return res.status(409).json({ message: 'An account with this email already exists' }); const user = { id: `user-${Date.now()}`, name: req.body.name.trim(), email, phone: req.body.phone || '', role: 'customer', passwordHash: await bcrypt.hash(req.body.password, 12), addresses: [] }; users.push(user); return res.status(201).json({ user: publicUser(user), token: signUser(user) }) })
router.post('/login', async (req, res) => { const email = cleanEmail(req.body.email); const user = users.find((u) => u.email === email); if (!user || !(await bcrypt.compare(req.body.password || '', user.passwordHash))) return res.status(401).json({ message: 'Email or password is incorrect' }); return res.json({ user: publicUser(user), token: signUser(user) }) })
router.get('/me', requireAuth, (req, res) => { const user = users.find((u) => u.id === req.user.id); return user ? res.json({ user: publicUser(user) }) : res.status(404).json({ message: 'User not found' }) })
router.post('/logout', (_req, res) => res.json({ message: 'Signed out' }))
function publicUser(user) { const { passwordHash, ...safe } = user; return safe }
export default router

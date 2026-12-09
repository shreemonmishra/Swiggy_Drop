import { Router } from 'express'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { orders, restaurants, users } from '../utils/seedData.js'

const router = Router()
router.use(requireAuth, requireRole('admin'))
router.get('/overview', (_req, res) => res.json({ metrics: { customers: users.length, restaurants: restaurants.length, orders: orders.length, revenue: orders.reduce((sum, order) => sum + order.total, 0) }, revenue: [12000, 18500, 14200, 24100, 21300, 27900, 30200], popularItems: restaurants.flatMap((r) => r.menu.slice(0, 1)).map((item) => ({ name: item.name, orders: Math.floor(Math.random() * 100) + 20 })) }))
router.get('/orders', (_req, res) => res.json({ orders }))
export default router

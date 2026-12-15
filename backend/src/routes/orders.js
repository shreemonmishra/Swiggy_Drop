import { Router } from 'express'
import { orders, restaurants } from '../utils/seedData.js'
import { optionalAuth, requireAuth, requireRole } from '../middleware/auth.js'
import { safeTotal } from '../utils/validation.js'

const router = Router()
let ioRef
export function setOrderIo(io) { ioRef = io }
router.post('/', requireAuth, (req, res) => { const { restaurantId, items, address, paymentMethod, coupon } = req.body; if (!restaurantId || !Array.isArray(items) || !items.length || !address) return res.status(400).json({ message: 'Restaurant, items and delivery address are required' }); const restaurant = restaurants.find((r) => r.id === restaurantId); if (!restaurant) return res.status(404).json({ message: 'Restaurant not found' }); const subtotal = safeTotal(items); const fees = subtotal > 599 ? 6 : 45; const total = Number(req.body.total) || subtotal + fees + Math.round(subtotal * .05); const order = { id: `CB-${Date.now().toString().slice(-7)}`, userId: req.user.id, restaurantId, restaurantName: restaurant.name, items, address, coupon: coupon || null, total, paymentMethod: paymentMethod || 'COD', paymentStatus: paymentMethod === 'COD' ? 'pending' : 'created', status: 'Order placed', eta: 5, createdAt: new Date().toISOString() }; orders.unshift(order); ioRef?.to(`order:${order.id}`).emit('order:update', order); simulateOrder(order); res.status(201).json({ order }) })
router.get('/', optionalAuth, (req, res) => { const list = req.user?.id ? orders.filter((o) => o.userId === req.user.id) : []; res.json({ orders: list }) })
router.get('/:id', requireAuth, (req, res) => { const order = orders.find((o) => o.id === req.params.id && (o.userId === req.user.id || ['admin', 'restaurant'].includes(req.user.role))); order ? res.json({ order }) : res.status(404).json({ message: 'Order not found' }) })
router.put('/:id/status', requireAuth, requireRole('admin', 'restaurant'), (req, res) => { const order = orders.find((o) => o.id === req.params.id); if (!order) return res.status(404).json({ message: 'Order not found' }); const allowed = ['Order placed', 'Restaurant accepted', 'Food preparation', 'Picked up', 'On the way', 'Delivered', 'Cancelled']; if (!allowed.includes(req.body.status)) return res.status(400).json({ message: 'Invalid order status' }); order.status = req.body.status; if (req.body.status === 'Delivered') order.eta = 0; ioRef?.to(`order:${order.id}`).emit('order:update', order); res.json({ order }) })
router.post('/:id/rider-handover', optionalAuth, (req, res) => {
  const otp = String(req.body?.otp || '').trim()
  if (otp !== '4829') {
    return res.status(400).json({ ok: false, message: 'Invalid rider handover OTP. Use 4829.' })
  }
  const order = orders.find((o) => o.id === req.params.id)
  if (order) {
    order.status = 'Delivered'
    order.eta = 0
    order.riderHandoverVerified = true
    ioRef?.to(`order:${order.id}`).emit('order:update', order)
  }
  res.json({ ok: true, status: 'Delivered', order: order || { id: req.params.id, status: 'Delivered', riderHandoverVerified: true } })
})
router.post('/:id/pool-handoff/complete', optionalAuth, (req, res) => {
  const order = orders.find((o) => o.id === req.params.id)
  if (order) {
    order.status = 'Order Verified'
    order.eta = 0
    order.poolHandoffVerified = true
    order.swiggyCashReward = 25
    ioRef?.to(`order:${order.id}`).emit('order:update', order)
  }
  res.json({ ok: true, rewardAmount: 25, rewardToken: 'SWIGGY-CASH-25', status: 'Order Verified', order: order || { id: req.params.id, status: 'Order Verified', poolHandoffVerified: true } })
})
function simulateOrder(order) { const updates = ['Restaurant accepted', 'Food preparation', 'Picked up', 'On the way', 'Delivered']; updates.forEach((status, index) => setTimeout(() => { const current = orders.find((item) => item.id === order.id); if (!current || current.status === 'Cancelled') return; current.status = status; current.eta = Math.max(0, (current.eta ?? 5) - 1); ioRef?.to(`order:${order.id}`).emit('order:update', current) }, (index + 1) * 90000)) }
export default router

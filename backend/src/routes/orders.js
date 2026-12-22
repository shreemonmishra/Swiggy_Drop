import { Router } from 'express'
import { orders, restaurants } from '../utils/seedData.js'
import { optionalAuth, requireAuth, requireRole } from '../middleware/auth.js'
import {
  claimRelayOrders,
  getRelayOrder,
  markPoolRewardClaimed,
  registerRelayOrder,
  verifyGateHandoff,
  verifyNeighborPoolOrder
} from '../lib/pool-relay-engine.js'

const router = Router()
let ioRef
const orderTimers = new Map()
export function setOrderIo(io) { ioRef = io }

export function clearOrderTimers(orderId) {
  const timers = orderTimers.get(String(orderId))
  if (!timers) return
  timers.forEach((timerId) => clearTimeout(timerId))
  orderTimers.delete(String(orderId))
}

function pickerFor(req) {
  const email = String(req.user?.email || '').toLowerCase()
  return {
    runnerId: String(req.user?.id || ''),
    collegeEmail: email,
    // Keep runner eligibility tied to the authenticated account, not request-supplied identity fields.
    collegeEmailVerified: email.endsWith('@college.edu'),
    completedOrdersCount: 3
  }
}

function engineOrderFor(id, order) {
  return getRelayOrder(id) || getRelayOrder(order?.orderReference) || null
}

function normalizeOrderItems(items, restaurant) {
  if (!Array.isArray(items) || !items.length) return null
  const menu = Array.isArray(restaurant.menu) ? restaurant.menu : []
  const normalized = items.map((item) => {
    const itemId = String(item.foodId || item.menu_item_id || item.menuItemId || item.id || '')
    const catalogItem = menu.find((food) => String(food.id || food.menu_item_id) === itemId)
    const quantity = Math.floor(Number(item.quantity))
    if (!catalogItem || !Number.isInteger(quantity) || quantity < 1) return null
    return {
      ...item,
      id: catalogItem.id,
      foodId: catalogItem.id,
      menu_item_id: catalogItem.menu_item_id || catalogItem.id,
      name: catalogItem.name,
      price: Number(catalogItem.price),
      quantity
    }
  })
  return normalized.every(Boolean) ? normalized : null
}

router.post('/', requireAuth, (req, res) => {
  const { restaurantId, items, address, paymentMethod, coupon } = req.body
  if (!restaurantId || !Array.isArray(items) || !items.length || !address) return res.status(400).json({ message: 'Restaurant, items and delivery address are required' })
  const restaurant = restaurants.find((r) => r.id === restaurantId)
  if (!restaurant) return res.status(404).json({ message: 'Restaurant not found' })
  const normalizedItems = normalizeOrderItems(items, restaurant)
  if (!normalizedItems) return res.status(400).json({ message: 'Items must match the selected restaurant menu with positive quantities' })
  const subtotal = normalizedItems.reduce((sum, item) => sum + item.price * item.quantity, 0)
  const fees = subtotal > 599 ? 6 : 45
  const total = subtotal + fees + Math.round(subtotal * .05)
  const order = { id: `CB-${Date.now().toString().slice(-7)}`, userId: req.user.id, restaurantId, restaurantName: restaurant.name, items: normalizedItems, address, coupon: coupon || null, total, paymentMethod: paymentMethod || 'COD', paymentStatus: paymentMethod === 'COD' ? 'pending' : 'created', status: 'Order placed', eta: 5, createdAt: new Date().toISOString() }
  const isPooled = req.body.deliveryMode === 'POOL_RELAY' || req.body.pool?.isPooled === true || req.body.flexDropActive === true
  if (isPooled) registerRelayOrder({ orderId: order.id, orderReference: order.id, restaurantName: restaurant.name, itemsSummary: normalizedItems.map((item) => `${item.quantity}× ${item.name}`).join(' · '), recipientName: req.user.name || 'Campus student', roomNumber: address, block: req.body.pool?.hostelBlock })
  orders.unshift(order)
  ioRef?.to(`order:${order.id}`).emit('order:update', order)
  if (!isPooled) simulateOrder(order)
  res.status(201).json({ order })
})
router.get('/', optionalAuth, (req, res) => { const list = req.user?.id ? orders.filter((o) => o.userId === req.user.id) : []; res.json({ orders: list }) })
router.get('/:id', requireAuth, (req, res) => { const order = orders.find((o) => o.id === req.params.id && (o.userId === req.user.id || ['admin', 'restaurant'].includes(req.user.role))); order ? res.json({ order }) : res.status(404).json({ message: 'Order not found' }) })
router.put('/:id/status', requireAuth, requireRole('admin', 'restaurant'), (req, res) => { const order = orders.find((o) => o.id === req.params.id); if (!order) return res.status(404).json({ message: 'Order not found' }); const allowed = ['Order placed', 'Restaurant accepted', 'Food preparation', 'Picked up', 'On the way', 'Delivered', 'Cancelled']; if (!allowed.includes(req.body.status)) return res.status(400).json({ message: 'Invalid order status' }); order.status = req.body.status; if (req.body.status === 'Delivered') { order.eta = 0; clearOrderTimers(order.id) } else if (req.body.status === 'Cancelled') { clearOrderTimers(order.id) } ioRef?.to(`order:${order.id}`).emit('order:update', order); res.json({ order }) })
router.post('/:id/rider-handover', requireAuth, (req, res) => {
  const order = orders.find((o) => o.id === req.params.id)
  const engineOrder = engineOrderFor(req.params.id, order)
  const otp = String(req.body?.otp || '').trim()
  const allowDemoOtp = process.env.NODE_ENV !== 'production' && process.env.ALLOW_DEMO_OTP_FALLBACK === 'true'
  const expectedOtp = engineOrder?.deliveryOtp || (allowDemoOtp ? '4829' : null)
  if (!expectedOtp) return res.status(409).json({ ok: false, message: 'No active handover OTP found for this order.' })
  if (otp !== expectedOtp) return res.status(400).json({ ok: false, message: 'Invalid rider handover OTP.' })
  if (engineOrder && !['GATE_HANDOFF_VERIFIED', 'DELIVERED_PIN_VERIFIED'].includes(engineOrder.status)) {
    try {
      const runner = pickerFor(req)
      if (engineOrder.status === 'AT_GATE_READY_FOR_DROP') claimRelayOrders({ runner, orderIds: [engineOrder.orderId] })
      if (getRelayOrder(engineOrder.orderId)?.status === 'CLAIMED_BY_RUNNER') verifyGateHandoff({ runner, orderIds: [engineOrder.orderId], sealPhotoConfirmed: true })
    } catch (error) {
      return res.status(error.status || 409).json({ ok: false, message: error.message })
    }
  }
  if (order) {
    order.status = 'Delivered'
    order.eta = 0
    order.riderHandoverVerified = true
    clearOrderTimers(order.id)
    ioRef?.to(`order:${order.id}`).emit('order:update', order)
  }
  res.json({ ok: true, status: 'Delivered', engineStatus: getRelayOrder(engineOrder?.orderId)?.status || null, order: order || { id: req.params.id, status: 'Delivered', riderHandoverVerified: true } })
})
router.post('/:id/pool-handoff/complete', requireAuth, (req, res) => {
  const order = orders.find((o) => o.id === req.params.id)
  const engineOrder = engineOrderFor(req.params.id, order)
  if (!engineOrder) return res.status(404).json({ ok: false, message: 'Pool relay order was not found' })
  const runner = pickerFor(req)
  if (engineOrder.runnerId !== runner.runnerId || !['GATE_HANDOFF_VERIFIED', 'DELIVERED_PIN_VERIFIED'].includes(engineOrder.status)) {
    return res.status(409).json({ ok: false, message: 'Rider handoff must be verified for this pool order first' })
  }
  const verifiedMates = Array.isArray(req.body?.verifiedMates) ? req.body.verifiedMates : []
  if (!verifiedMates.length || verifiedMates.some((mate) => !mate || typeof mate !== 'object' || !mate.orderId || !mate.recipientPin)) {
    return res.status(400).json({ ok: false, message: 'Each verified pool mate must include orderId and recipientPin' })
  }
  try {
    const verifiedOrders = verifiedMates.map((mate) => verifyNeighborPoolOrder({ runner, relayOrderId: mate.orderId, recipientPin: mate.recipientPin }))
    if (verifiedOrders.some((result) => !['DELIVERED_PIN_VERIFIED'].includes(result.order.status))) return res.status(409).json({ ok: false, message: 'Every pool mate must pass delivery OTP verification' })
    const alreadyRewarded = order?.poolHandoffVerified === true || engineOrder.poolRewardClaimed === true
    if (!alreadyRewarded) {
      if (order) {
        order.status = 'Order Verified'
        order.eta = 0
        order.poolHandoffVerified = true
        order.swiggyCashReward = 25
        ioRef?.to(`order:${order.id}`).emit('order:update', order)
      }
      markPoolRewardClaimed(engineOrder.orderId)
    }
    res.json({ ok: true, rewardAmount: 25, rewardToken: 'SWIGGY-CASH-25', alreadyRewarded, status: 'Order Verified', order: order || { id: req.params.id, status: 'Order Verified', poolHandoffVerified: true } })
  } catch (error) {
    res.status(error.status || 409).json({ ok: false, message: error.message })
  }
})
function simulateOrder(order) {
  clearOrderTimers(order.id)
  const updates = ['Restaurant accepted', 'Food preparation', 'Picked up', 'On the way', 'Delivered']
  const timers = updates.map((status, index) => {
    const timerId = setTimeout(() => {
      const current = orders.find((item) => item.id === order.id)
      if (!current || current.status === 'Cancelled' || current.status === 'Delivered') {
        clearOrderTimers(order.id)
        return
      }
      current.status = status
      current.eta = Math.max(0, (current.eta ?? 5) - 1)
      if (status === 'Delivered') clearOrderTimers(order.id)
      ioRef?.to(`order:${order.id}`).emit('order:update', current)
    }, (index + 1) * 90000)
    timerId.unref?.()
    return timerId
  })
  orderTimers.set(String(order.id), timers)
}
export function getActiveSimulationTimerCount(orderId) {
  return orderTimers.get(String(orderId))?.length || 0
}
export default router

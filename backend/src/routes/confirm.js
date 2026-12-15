import { Router } from 'express'
import { callFoodMCP, getSimulationFixtures, resolveHostelAddress } from '../lib/mcp-client.js'
import { configureHostelPoolState, getHostelPoolState, normalizeScheduledSlot, scheduledSlotLabel } from '../lib/batch-engine.js'
import { createSecurityCustody } from '../lib/relay-engine.js'

const router = Router()
const CONFIRM_LITERAL = 'EXPLICIT_USER_CONFIRM'

function normalizeItems(items) {
  if (!Array.isArray(items) || !items.length) return null
  const normalized = items.map((item) => ({
    menu_item_id: String(item.menu_item_id || item.menuItemId || item.id || ''),
    quantity: Math.max(1, Math.floor(Number(item.quantity))),
    price: Number(item.price),
    name: String(item.name || '')
  }))
  if (normalized.some((item) => !item.menu_item_id || !Number.isFinite(item.price) || item.price <= 0 || !Number.isInteger(item.quantity))) return null
  return normalized
}

async function currentHostelPool(req) {
  const fixtures = await getSimulationFixtures()
  const fixturePool = fixtures.hostelPoolState || {}
  const requested = req.body.hasOpenPool
  const hasOpenPool = requested === undefined ? fixturePool.hasOpenPool !== false : requested === true
  configureHostelPoolState({ ...fixturePool, hasOpenPool })
  return getHostelPoolState()
}

router.post('/', async (req, res, next) => {
  if (req.body.userConfirmed !== CONFIRM_LITERAL) return res.status(400).json({ message: `Confirmation must equal ${CONFIRM_LITERAL}` })
  try {
    const items = normalizeItems(req.body.items)
    const totalPayable = Number(req.body.totalPayable)
    if (!items || !Number.isFinite(totalPayable) || totalPayable <= 0 || totalPayable > 1000) return res.status(400).json({ message: 'A valid item list and totalPayable up to ₹1,000 are required' })
    const itemsSubtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0)
    const packagingCharge = 15
    const gstEstimate = Math.round(itemsSubtotal * 0.05)
    const pool = await currentHostelPool(req)
    const hasOpenPool = pool.hasOpenPool === true
    const deliveryMode = hasOpenPool ? 'POOL_RELAY' : 'SECURITY_GUARD'
    const deliveryFee = hasOpenPool ? 0 : Number(pool.deliveryFeeWaived || 35)
    const platformFee = 6
    const expectedTotal = itemsSubtotal + packagingCharge + gstEstimate + deliveryFee + platformFee
    if (totalPayable !== expectedTotal) return res.status(400).json({ message: 'totalPayable does not match the deterministic all-in item, packaging, tax and delivery calculation' })
    const scheduledSlot = normalizeScheduledSlot(req.body.scheduledSlot)
    const address = await resolveHostelAddress()
    const cart = await callFoodMCP('update_food_cart', {
      addressId: address.addressId,
      restaurantId: req.body.restaurantId,
      items: items.map(({ menu_item_id, quantity }) => ({ menu_item_id, quantity }))
    })
    let order = null
    let liveOrderPlaced = false
    const traces = [address.trace, cart.trace].filter(Boolean)
    if (process.env.EXECUTE_LIVE_COD_ORDER === 'true') {
      const placed = await callFoodMCP('place_food_order', {
        addressId: address.addressId,
        restaurantId: req.body.restaurantId,
        cartId: cart.data?.cartId,
        paymentMethod: 'COD',
        paymentStatus: 'pending',
        scheduledSlot,
        userConfirmed: CONFIRM_LITERAL
      })
      order = placed.data
      liveOrderPlaced = !placed.degraded
      if (placed.trace) traces.push(placed.trace)
    }
    const orderReference = order?.orderReference || `SIM-CAMPUS-${Date.now().toString().slice(-8)}`
    const securityCustody = hasOpenPool ? null : createSecurityCustody({
      orderId: orderReference,
      orderReference,
      restaurantName: req.body.restaurantName || 'Campus kitchen',
      itemsSummary: items.map((item) => `${item.quantity}× ${item.name}`).join(' · '),
      recipientName: req.body.recipientName || 'You',
      roomNumber: req.body.roomNumber || 'Hostel Block B room',
      gateName: pool.gateName,
      guardName: pool.guardName
    })
    res.json({
      confirmationReceipt: {
        confirmation: CONFIRM_LITERAL,
        confirmedAt: new Date().toISOString(),
        addressId: address.addressId,
        addressLabel: address.label,
        restaurantId: req.body.restaurantId,
        scheduledSlot,
        scheduledSlotLabel: scheduledSlotLabel(scheduledSlot),
        deliveryMode,
        hostelPool: { hasOpenPool, hostelBlock: pool.hostelBlock, gateName: pool.gateName, participantsCount: pool.participantsCount || 0, targetCapacity: pool.targetCapacity, poolRemainingMs: pool.poolRemainingMs || null },
        securityCustody,
        billing: { itemsSubtotal, packagingCharge, platformFee, gstEstimate, deliveryFee, totalPayable },
        totalPayable,
        eta: 5,
        paymentMethod: 'COD',
        paymentStatus: 'pending'
      },
      cart: cart.data,
      order,
      eta: 5,
      liveOrderPlaced,
      deliveryMode,
      securityCustody,
      liveOrderEnabled: process.env.EXECUTE_LIVE_COD_ORDER === 'true',
      degraded: Boolean(address.degraded || cart.degraded || (order && process.env.EXECUTE_LIVE_COD_ORDER === 'true' && !liveOrderPlaced)),
      traces,
      unitEconomics: { riderMinutesSaved: hasOpenPool ? 14 : 0, deliveryCostDelta: hasOpenPool ? -24 : 0, aovLift: totalPayable, netMarginDelta: hasOpenPool ? 37 : 12 }
    })
  } catch (error) {
    next(error)
  }
})

export default router

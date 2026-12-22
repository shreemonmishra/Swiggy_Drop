import { Router } from 'express'
import { optionalAuth } from '../middleware/auth.js'
import { callFoodMCP, getSimulationFixtures, resolveHostelAddress } from '../lib/mcp-client.js'
import {
  configureHostelPoolState,
  getFlexDropPool,
  getHostelPoolState,
  joinFlexDrop,
  normalizeScheduledSlot,
  scheduledSlotLabel,
  createSecurityCustody,
  registerRelayOrder
} from '../lib/pool-relay-engine.js'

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

async function normalizeAuthorizedItems(items, restaurantId) {
  if (!items || !restaurantId) return null
  const menuResult = await callFoodMCP('get_restaurant_menu', { restaurantId: String(restaurantId) })
  const data = menuResult.data || {}
  const resolvedRestaurantId = data.restaurantId || data.restaurant?.restaurantId || data.restaurant?.id
  if (resolvedRestaurantId && String(resolvedRestaurantId) !== String(restaurantId)) return null
  const rawItems = Array.isArray(data.items)
    ? data.items
    : Array.isArray(data.restaurant?.menu?.items)
      ? data.restaurant.menu.items
      : Array.isArray(data.restaurant?.menu)
        ? data.restaurant.menu
        : []
  const catalog = new Map(rawItems.map((item) => [String(item.menu_item_id || item.menuItemId || item.id || ''), item]))
  const authorized = items.map((item) => {
    const catalogItem = catalog.get(item.menu_item_id)
    const price = Number(catalogItem?.price ?? catalogItem?.finalPrice ?? catalogItem?.offerPrice)
    if (!catalogItem || !Number.isFinite(price) || price <= 0) return null
    return {
      menu_item_id: item.menu_item_id,
      quantity: item.quantity,
      price,
      name: String(catalogItem.name || catalogItem.itemName || item.name)
    }
  })
  return authorized.every(Boolean) ? authorized : null
}

async function configureFromFixtures(req) {
  const fixtures = await getSimulationFixtures()
  const fixturePool = fixtures.hostelPoolState || {}
  const requested = req.body?.hasOpenPool
  const configuredOpen = fixturePool.hasOpenPool !== false
  const hasOpenPool = requested === false || String(requested).toLowerCase() === 'false' ? false : configuredOpen
  configureHostelPoolState(fixturePool)
  return { ...getHostelPoolState(), ...fixturePool, hasOpenPool }
}

router.post('/', optionalAuth, async (req, res, next) => {
  // INV-2: an order cannot be placed without an explicit user confirmation token.
  if (req.body?.userConfirmed !== CONFIRM_LITERAL) return res.status(403).json({ message: `Confirmation must equal ${CONFIRM_LITERAL}`, code: 'INV-2' })
  if (!req.user) return res.status(401).json({ message: 'Please sign in to confirm a campus order' })
  try {
    const submittedItems = normalizeItems(req.body.items)
    const submittedTotal = Number(req.body.totalPayable)
    if (!submittedItems || !Number.isFinite(submittedTotal) || submittedTotal < 0 || submittedTotal > 1000) return res.status(400).json({ message: 'A valid item list and totalPayable up to ₹1,000 are required' })
    const items = await normalizeAuthorizedItems(submittedItems, req.body.restaurantId)
    if (!items) return res.status(400).json({ message: 'Items must match the authoritative restaurant menu' })
    const itemsSubtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0)
    const packagingCharge = 15
    const gstEstimate = Math.round(itemsSubtotal * 0.05)
    const pool = await configureFromFixtures(req)
    const address = await resolveHostelAddress('food')
    const livePool = getFlexDropPool({
      addressId: address.addressId,
      gateLabel: pool.gateName || address.label,
      hostelBlock: pool.hostelBlock,
      capacity: pool.targetCapacity,
      hasOpenPool: pool.hasOpenPool
    })
    const hasOpenPool = livePool.hasOpenPool === true && livePool.canJoinOrAdd !== false
    const deliveryMode = hasOpenPool ? 'POOL_RELAY' : 'SECURITY_GUARD'
    const deliveryFee = hasOpenPool ? 0 : Number(pool.deliveryFeeWaived || 35)
    const platformFee = 6
    const baseTotal = itemsSubtotal + packagingCharge + gstEstimate + deliveryFee + platformFee
    const campusCreditDiscount = Math.min(baseTotal, Math.max(0, Number(req.body.campusCreditDiscount || 0)))
    const expectedTotal = baseTotal - campusCreditDiscount
    if (submittedTotal !== expectedTotal) return res.status(400).json({ message: 'totalPayable does not match the deterministic all-in item, packaging, tax and delivery calculation' })
    const scheduledSlot = normalizeScheduledSlot(req.body.scheduledSlot)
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
    const orderReference = order?.orderReference || `SIM-CAMPUS-${Date.now().toString().slice(-8)}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`
    const registeredRelayOrder = hasOpenPool ? registerRelayOrder({
      orderId: orderReference,
      orderReference,
      restaurantName: req.body.restaurantName || 'Campus kitchen',
      itemsSummary: items.map((item) => `${item.quantity}× ${item.name}`).join(' · '),
      recipientName: req.body.recipientName || 'You',
      roomNumber: req.body.roomNumber || 'Hostel Block B room',
      block: pool.hostelBlock
    }) : null
    const joinedPool = hasOpenPool
      ? joinFlexDrop({
          addressId: address.addressId,
          gateLabel: pool.gateName || address.label,
          hostelBlock: pool.hostelBlock,
          participantId: req.body.participantId || req.user?.id || orderReference,
          displayName: req.body.displayName || req.user?.name || req.body.recipientName || 'Campus group',
          people: req.body.people || 1,
          orderId: orderReference,
          capacity: pool.targetCapacity,
          hasOpenPool: pool.hasOpenPool
        })
      : null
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
    const poolReceipt = joinedPool || livePool
    res.json({
      confirmationReceipt: {
        id: orderReference,
        orderReference,
        confirmation: CONFIRM_LITERAL,
        confirmedAt: new Date().toISOString(),
        addressId: address.addressId,
        addressLabel: address.label,
        restaurantId: req.body.restaurantId,
        scheduledSlot,
        scheduledSlotLabel: scheduledSlotLabel(scheduledSlot),
        deliveryMode,
        hostelPool: { hasOpenPool, hostelBlock: poolReceipt.hostelBlock, gateName: poolReceipt.gateName || pool.gateName, poolId: poolReceipt.poolId, participantsCount: poolReceipt.participantsCount || 0, targetCapacity: poolReceipt.targetCapacity, poolRemainingMs: poolReceipt.poolRemainingMs || null, poolClosesAt: poolReceipt.poolClosesAt || null },
        securityCustody,
        billing: { itemsSubtotal, packagingCharge, platformFee, gstEstimate, deliveryFee, campusCreditDiscount, totalPayable: submittedTotal },
        totalPayable: submittedTotal,
        eta: 5,
        paymentMethod: 'COD',
        paymentStatus: 'pending'
      },
      cart: cart.data,
      order,
      relayOrder: registeredRelayOrder,
      eta: 5,
      liveOrderPlaced,
      deliveryMode,
      securityCustody,
      liveOrderEnabled: process.env.EXECUTE_LIVE_COD_ORDER === 'true',
      degraded: Boolean(address.degraded || cart.degraded || (order && process.env.EXECUTE_LIVE_COD_ORDER === 'true' && !liveOrderPlaced)),
      traces,
      unitEconomics: { riderMinutesSaved: hasOpenPool ? 14 : 0, deliveryCostDelta: hasOpenPool ? -24 : 0, aovLift: submittedTotal, netMarginDelta: hasOpenPool ? 37 : 12 }
    })
  } catch (error) {
    next(error)
  }
})

export default router

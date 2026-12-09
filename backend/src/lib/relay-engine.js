const STATE_KEY = '__crumblyRelayState'
const CLAIM_WINDOW_MS = 3 * 60 * 1000
const SLA_MS = 12 * 60 * 1000
const BOUNTY_PER_DROP = 25

function state() {
  if (!globalThis[STATE_KEY]) {
    globalThis[STATE_KEY] = { orders: new Map(), runners: new Map(), seeded: false }
  }
  return globalThis[STATE_KEY]
}

function relayError(message, status = 400) {
  const error = new Error(message)
  error.status = status
  return error
}

function nowIso(now = Date.now()) { return new Date(now).toISOString() }
function runnerKey(runner = {}) { return String(runner.runnerId || runner.id || runner.collegeEmail || '') }
function checksum(value) { return [...String(value)].reduce((sum, character) => sum + character.charCodeAt(0), 0) }
function deterministicOtp(value) { return String(1000 + (checksum(value) % 9000)) }
function rackSlot(value) { return `Main Gate #2 • Rack B-${(checksum(value) % 8) + 1}` }
function isReadyForDrop(order) { return order.status === 'AT_GATE_READY_FOR_DROP' }
function runnerIsEligible(runner) {
  const email = String(runner.collegeEmail || '')
  return runner.collegeEmailVerified === true && Number(runner.completedOrdersCount) >= 3 && /@college\.edu$/i.test(email)
}

function normalizeOrder(order, now = Date.now()) {
  const orderId = String(order.orderId || order.relayOrderId || order.id)
  const deliveryOtp = String(order.deliveryOtp || order.recipientPin || deterministicOtp(orderId))
  return {
    ...order,
    orderId,
    relayOrderId: orderId,
    orderReference: order.orderReference || orderId,
    recipientName: order.recipientName || 'Hostel resident',
    roomNumber: order.roomNumber || order.floor || order.wing || 'Hostel room',
    itemsSummary: order.itemsSummary || order.restaurantName || 'Sealed food bag',
    status: order.status || 'AT_GATE_READY_FOR_DROP',
    custodyType: order.custodyType || 'POOL_RELAY',
    deliveryOtp,
    recipientPin: deliveryOtp,
    bountyClaimed: order.bountyClaimed === true || order.awarded === true,
    arrivedAt: order.arrivedAt ? new Date(order.arrivedAt).toISOString() : nowIso(now),
    bagCount: Number(order.bagCount) || 1,
    custodyOtp: order.custodyOtp || deterministicOtp(`${orderId}:custody`),
    rackSlot: order.rackSlot || rackSlot(orderId),
    custodyWarning: 'Only share the collection OTP with the Main Gate security guard.',
    restaurantName: order.restaurantName || 'Campus kitchen'
  }
}

export function seedRelayOrders(orders = [], now = Date.now()) {
  const current = state()
  if (current.seeded) return
  orders.forEach((order) => {
    const normalized = normalizeOrder(order, now)
    current.orders.set(normalized.orderId, normalized)
  })
  current.seeded = true
}

export function resetRelayState() {
  globalThis[STATE_KEY] = { orders: new Map(), runners: new Map(), seeded: false }
}

export function expireRelayOrders(now = Date.now()) {
  const current = state()
  for (const order of current.orders.values()) {
    if (isReadyForDrop(order) && now - new Date(order.arrivedAt).getTime() > CLAIM_WINDOW_MS) {
      order.status = 'SECURITY_GUARD_CUSTODY'
      order.custodyType = 'SECURITY_GUARD'
      order.custodyAt = nowIso(now)
      order.collectionOtp = order.collectionOtp || deterministicOtp(`${order.orderId}:collection`)
      order.rackSlot = order.rackSlot || rackSlot(order.orderId)
    }
    if (order.status === 'GATE_HANDOFF_VERIFIED' && order.slaExpiresAt && now > new Date(order.slaExpiresAt).getTime()) {
      order.status = 'SLA_BREACHED_FLAGGED'
      order.slaBreachedAt = nowIso(now)
    }
  }
}

function activeClaims(runnerId) {
  return [...state().orders.values()].filter((order) => order.runnerId === runnerId && ['CLAIMED_BY_RUNNER', 'GATE_HANDOFF_VERIFIED'].includes(order.status))
}

function walletFor(runnerId) {
  const current = state()
  if (!current.runners.has(runnerId)) current.runners.set(runnerId, { runnerId, balance: 0, ledger: [] })
  return current.runners.get(runnerId)
}

export function claimRelayOrders({ runner, orderIds, now = Date.now() }) {
  expireRelayOrders(now)
  const runnerId = runnerKey(runner)
  if (!runnerId || !runnerIsEligible(runner)) throw relayError('Runner must use a verified @college.edu account and have at least 3 completed orders', 403)
  if (!Array.isArray(orderIds) || !orderIds.length || orderIds.length > 2) throw relayError('A runner may claim one or two orders', 400)
  if (activeClaims(runnerId).length + orderIds.length > 2) throw relayError('Runner already has the maximum of two active bags', 409)
  const current = state()
  const orders = orderIds.map((id) => current.orders.get(String(id)))
  if (orders.some((order) => !order)) throw relayError('One or more relay orders were not found', 404)
  if (orders.some((order) => !isReadyForDrop(order) || order.custodyType !== 'POOL_RELAY')) throw relayError('Only pool relay bags ready at the gate can be claimed', 409)
  orders.forEach((order) => {
    order.status = 'CLAIMED_BY_RUNNER'
    order.runnerId = runnerId
    order.runnerEmail = runner.collegeEmail
    order.claimedAt = nowIso(now)
  })
  return orders.map((order) => ({ ...order }))
}

export function verifyGateHandoff({ runner, orderIds, batchHandoffOtp, sealPhotoConfirmed, now = Date.now() }) {
  const runnerId = runnerKey(runner)
  if (!runnerId || !runnerIsEligible(runner)) throw relayError('Runner eligibility could not be verified', 403)
  if (sealPhotoConfirmed !== true) throw relayError('Tamper-seal photo confirmation is required', 400)
  const current = state()
  const orders = (orderIds || []).map((id) => current.orders.get(String(id)))
  if (!orders.length || orders.some((order) => !order || order.runnerId !== runnerId || order.status !== 'CLAIMED_BY_RUNNER')) throw relayError('Orders must be claimed by this runner before gate handoff', 409)
  if (batchHandoffOtp && orders.some((order) => order.batchHandoffOtp && String(order.batchHandoffOtp) !== String(batchHandoffOtp))) throw relayError('Batch handoff OTP is incorrect', 403)
  orders.forEach((order) => {
    order.status = 'GATE_HANDOFF_VERIFIED'
    order.handoffAt = nowIso(now)
    order.slaExpiresAt = nowIso(now + SLA_MS)
    order.sealPhotoConfirmedAt = nowIso(now)
  })
  return orders.map((order) => ({ ...order }))
}

export function verifyDoorstepPin({ runner, relayOrderId, recipientPin, now = Date.now() }) {
  expireRelayOrders(now)
  const runnerId = runnerKey(runner)
  const order = state().orders.get(String(relayOrderId))
  if (!order || order.runnerId !== runnerId) throw relayError('Relay order is not assigned to this runner', 404)
  if (!['CLAIMED_BY_RUNNER', 'GATE_HANDOFF_VERIFIED'].includes(order.status)) throw relayError('This relay bag is not ready for runner delivery', 409)
  if (order.status === 'GATE_HANDOFF_VERIFIED' && order.slaExpiresAt && now > new Date(order.slaExpiresAt).getTime()) throw relayError('The relay delivery window has expired', 409)
  if (String(order.deliveryOtp) !== String(recipientPin || '')) throw relayError('Delivery OTP is incorrect', 403)
  order.status = 'DELIVERED_PIN_VERIFIED'
  order.deliveredAt = nowIso(now)
  const wallet = walletFor(runnerId)
  if (!order.bountyClaimed) {
    order.bountyClaimed = true
    order.awarded = true
    const amount = BOUNTY_PER_DROP * (Number(order.bagCount) || 1)
    wallet.balance += amount
    wallet.ledger.push({ id: `bounty-${order.orderId}`, orderId: order.orderId, amount, awardedAt: nowIso(now), reason: 'Verified hostel relay delivery' })
  }
  return { order: { ...order }, wallet: { ...wallet, ledger: wallet.ledger.map((entry) => ({ ...entry })) } }
}

export function createSecurityCustody({ orderId, orderReference, restaurantName, itemsSummary, recipientName, roomNumber, now = Date.now(), gateName = 'Main Gate #2 Security Cabin', guardName = 'Ramesh Kumar (Gate Duty)' }) {
  const current = state()
  const id = String(orderId || orderReference || `ORD-${Date.now()}`)
  const existing = current.orders.get(id)
  if (existing?.custodyType === 'SECURITY_GUARD') return { ...existing }
  const order = normalizeOrder({
    orderId: id,
    orderReference: orderReference || id,
    restaurantName,
    itemsSummary,
    recipientName,
    roomNumber,
    custodyType: 'SECURITY_GUARD',
    status: 'SECURITY_GUARD_CUSTODY',
    collectionOtp: deterministicOtp(`${id}:collection`),
    rackSlot: rackSlot(id),
    gateName,
    guardName
  }, now)
  order.collectionOtp = order.collectionOtp || deterministicOtp(`${id}:collection`)
  order.collectionVerified = false
  order.custodyAt = nowIso(now)
  current.orders.set(id, order)
  return { ...order }
}

export function verifySecurityCollection({ orderId, collectionOtp, now = Date.now() }) {
  const order = state().orders.get(String(orderId))
  if (!order || order.custodyType !== 'SECURITY_GUARD') throw relayError('Security custody order was not found', 404)
  if (order.status === 'COLLECTED' && order.collectionVerified) return { order: { ...order }, alreadyCollected: true }
  if (String(order.collectionOtp) !== String(collectionOtp || '')) throw relayError('Collection OTP is incorrect', 403)
  order.status = 'COLLECTED'
  order.collectionVerified = true
  order.collectedAt = nowIso(now)
  return { order: { ...order }, alreadyCollected: false }
}

export function simulateGateArrival({ relayOrderId, now = Date.now() }) {
  const order = state().orders.get(String(relayOrderId))
  if (!order) throw relayError('Relay order was not found', 404)
  order.status = 'AT_GATE_READY_FOR_DROP'
  order.custodyType = 'POOL_RELAY'
  order.arrivedAt = nowIso(now)
  order.runnerId = undefined
  order.runnerEmail = undefined
  order.claimedAt = undefined
  order.handoffAt = undefined
  order.slaExpiresAt = undefined
  order.bountyClaimed = false
  order.awarded = false
  return { ...order }
}

export function getRunnerWallet(runnerId) {
  const wallet = walletFor(String(runnerId || 'guest-runner'))
  return { ...wallet, ledger: wallet.ledger.map((entry) => ({ ...entry })) }
}

export function relayUnitEconomics(orders = []) {
  const count = orders.length
  return {
    riderDwellMinutesSaved: count * 14,
    neighborFeeDiscount: count * 20,
    runnerCreditEarned: count * BOUNTY_PER_DROP,
    swiggyNetMarginDelta: count * 37,
    riderMinutesSaved: count * 14,
    deliveryCostDelta: -(count * 24),
    aovLift: count * 180,
    netMarginDelta: count * 37
  }
}

export function getRelaySnapshot({ block, runnerId, poolState, now = Date.now() } = {}) {
  expireRelayOrders(now)
  const orders = [...state().orders.values()].filter((order) => !block || !order.block || order.block === block || order.custodyType === 'SECURITY_GUARD')
  const opportunities = orders.filter((order) => isReadyForDrop(order) && order.custodyType === 'POOL_RELAY')
  const runnerOrders = runnerId ? orders.filter((order) => order.runnerId === String(runnerId) && ['CLAIMED_BY_RUNNER', 'GATE_HANDOFF_VERIFIED'].includes(order.status)) : []
  const custodyOrders = orders.filter((order) => order.custodyType === 'SECURITY_GUARD')
  return {
    orders: orders.map((order) => ({ ...order })),
    opportunities: opportunities.map((order) => ({ ...order })),
    runnerOrders: runnerOrders.map((order) => ({ ...order })),
    custodyOrders: custodyOrders.map((order) => ({ ...order })),
    wallet: getRunnerWallet(runnerId),
    unitEconomics: relayUnitEconomics(orders.filter((order) => order.status === 'DELIVERED_PIN_VERIFIED')),
    hostelPoolState: poolState || null,
    hasOpenPool: poolState?.hasOpenPool === true
  }
}

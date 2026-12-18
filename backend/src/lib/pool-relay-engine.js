const SLOT_MS = 15 * 60 * 1000
const DEFAULT_CAPACITY = 6
const CLAIM_WINDOW_MS = 3 * 60 * 1000
const SLA_MS = 12 * 60 * 1000
const BOUNTY_PER_DROP = 25
const GUARD_CUSTODY_STATUS = 'AT_GATE_WITH_SECURITY_GUARD'
const GUARD_COLLECTION_STATUS = 'COLLECTED_FROM_GUARD'
const GUARD_CUSTODY_TYPE = 'SECURITY_GUARD'
const STATE_KEY = '__crumblyPoolRelayState'

const DEFAULT_HOSTEL_POOL = {
  hostelBlock: 'Hostel Block B',
  gateName: 'Main Gate #2 Security Cabin',
  guardName: 'Ramesh Kumar (Gate Duty)',
  targetCapacity: DEFAULT_CAPACITY,
  deliveryFeeWaived: 35,
  bountyPerDrop: BOUNTY_PER_DROP,
  hasOpenPool: true,
  poolWindowMinutes: 15,
  guardRackSlot: 'Main Gate #2 • Rack B-2'
}

function state() {
  if (!globalThis[STATE_KEY]) {
    globalThis[STATE_KEY] = {
      pools: new Map(),
      hostelPool: { ...DEFAULT_HOSTEL_POOL },
      relay: { orders: new Map(), runners: new Map(), seeded: false }
    }
  }
  return globalThis[STATE_KEY]
}

function relayError(message, status = 400) {
  const error = new Error(message)
  error.status = status
  return error
}

function nowIso(now = Date.now()) { return new Date(now).toISOString() }
function cleanPeople(value) {
  const people = Math.floor(Number(value))
  return Number.isFinite(people) && people > 0 ? people : 1
}
function blockSlug(value = '') {
  return String(value).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'campus'
}
function slotFor(date = new Date()) {
  const slotStartMs = Math.floor(date.getTime() / SLOT_MS) * SLOT_MS
  return { slotStartMs, slotEndMs: slotStartMs + SLOT_MS, slotId: `flex-${slotStartMs}` }
}
function poolKey({ addressId, hostelBlock, gateLabel, slotId }) {
  return `${addressId}:${blockSlug(hostelBlock || gateLabel)}:${slotId}`
}

export const SCHEDULED_SLOTS = Object.freeze({
  NOW: 'Deliver Now',
  LECTURE_BREAK_13_15: '1:15 PM Lecture Break Slot',
  MESS_SKIP_20_00: '8:00 PM Mess-Skip Dinner Drop'
})

export function normalizeScheduledSlot(value) {
  return Object.prototype.hasOwnProperty.call(SCHEDULED_SLOTS, value) ? value : 'NOW'
}

export function scheduledSlotLabel(value) {
  return SCHEDULED_SLOTS[normalizeScheduledSlot(value)]
}

export function configureHostelPoolState(nextState = {}) {
  const current = state().hostelPool
  state().hostelPool = {
    ...current,
    ...nextState,
    targetCapacity: Math.max(1, Number(nextState.targetCapacity || current.targetCapacity || DEFAULT_CAPACITY)),
    poolWindowMinutes: Math.max(1, Number(nextState.poolWindowMinutes || current.poolWindowMinutes || 15)),
    guardRackSlot: nextState.guardRackSlot || current.guardRackSlot || DEFAULT_HOSTEL_POOL.guardRackSlot
  }
}

export function getHostelPoolState() {
  return { ...state().hostelPool }
}

function makePool({ addressId, gateLabel, hostelBlock, now = new Date(), capacity = DEFAULT_CAPACITY, scheduledSlot = 'NOW' }) {
  const slot = slotFor(now)
  const normalizedScheduledSlot = normalizeScheduledSlot(scheduledSlot)
  return {
    poolId: `pool_${blockSlug(hostelBlock || gateLabel)}_${blockSlug(addressId)}_${slot.slotId}`,
    poolType: '15-Min FlexDrop Gate Batch',
    hostelBlock: hostelBlock || gateLabel || 'Campus Gate',
    addressId,
    gateLabel: gateLabel || 'Hostel Block B Main Gate',
    scheduledSlot: normalizedScheduledSlot,
    scheduledSlotLabel: scheduledSlotLabel(normalizedScheduledSlot),
    slotStart: new Date(slot.slotStartMs).toISOString(),
    slotEnd: new Date(slot.slotEndMs).toISOString(),
    capacity: Math.max(1, Number(capacity) || DEFAULT_CAPACITY),
    participants: [],
    totalPeople: 0,
    status: 'OPEN',
    deliveryFee: 0,
    createdAt: new Date(now).toISOString()
  }
}

function getOrCreatePool({ addressId, gateLabel, hostelBlock, now = new Date(), capacity = DEFAULT_CAPACITY, scheduledSlot = 'NOW' }) {
  if (!addressId) throw new Error('A resolved addressId is required for the hostel pool')
  const slot = slotFor(now)
  const key = poolKey({ addressId, hostelBlock, gateLabel, slotId: slot.slotId })
  let pool = state().pools.get(key)
  if (!pool) {
    pool = makePool({ addressId, gateLabel, hostelBlock, now, capacity, scheduledSlot })
    state().pools.set(key, pool)
  }
  return pool
}

export function snapshotPool(pool, now = new Date(), options = {}) {
  const poolClosesAt = new Date(pool.slotEnd).getTime()
  const remaining = Math.max(0, poolClosesAt - new Date(now).getTime())
  const configuredOpen = options.hasOpenPool === undefined ? state().hostelPool.hasOpenPool !== false : options.hasOpenPool !== false
  const status = configuredOpen && remaining > 0 && pool.status !== 'FULL'
    ? pool.status
    : configuredOpen && pool.status === 'FULL' ? 'FULL' : 'CLOSED'
  return {
    ...pool,
    hostelBlock: pool.hostelBlock || state().hostelPool.hostelBlock,
    gateName: pool.gateLabel || state().hostelPool.gateName,
    guardName: state().hostelPool.guardName,
    status,
    deliveryFeeWaived: state().hostelPool.deliveryFeeWaived,
    bountyPerDrop: state().hostelPool.bountyPerDrop,
    hasOpenPool: configuredOpen && remaining > 0,
    closesAt: pool.slotEnd,
    poolClosesAt,
    targetCapacity: pool.capacity,
    participantsCount: pool.totalPeople,
    poolRemainingMs: remaining,
    canJoinOrAdd: configuredOpen && remaining > 0 && status === 'OPEN' && pool.totalPeople < pool.capacity,
    participants: pool.participants.map((participant) => ({ ...participant }))
  }
}

export function getFlexDropPool({ addressId, gateLabel, hostelBlock, now = new Date(), capacity = DEFAULT_CAPACITY, scheduledSlot = 'NOW', hasOpenPool }) {
  return snapshotPool(getOrCreatePool({ addressId, gateLabel, hostelBlock, now, capacity, scheduledSlot }), now, { hasOpenPool })
}

export function joinFlexDrop({ addressId, gateLabel, hostelBlock, participantId, displayName, people = 1, orderId = null, scheduledSlot = 'NOW', capacity = DEFAULT_CAPACITY, now = new Date(), hasOpenPool }) {
  const pool = getOrCreatePool({ addressId, gateLabel, hostelBlock, now, capacity, scheduledSlot })
  const requestedPeople = cleanPeople(people)
  const participantKey = String(participantId || 'campus-student')
  const existing = pool.participants.find((participant) => participant.participantId === participantKey)
  if (existing) {
    if (orderId && !existing.orderId) existing.orderId = orderId
    return snapshotPool(pool, now, { hasOpenPool })
  }
  const configuredOpen = hasOpenPool === undefined ? state().hostelPool.hasOpenPool !== false : hasOpenPool !== false
  if (!configuredOpen || new Date(pool.slotEnd).getTime() <= new Date(now).getTime()) {
    throw Object.assign(new Error('There is no open hostel pool right now'), { status: 409 })
  }
  if (pool.totalPeople + requestedPeople > pool.capacity) {
    throw Object.assign(new Error('This hostel pool is full'), { status: 409 })
  }
  pool.participants.push({
    participantId: participantKey,
    displayName: String(displayName || 'Campus group').slice(0, 80),
    people: requestedPeople,
    orderId,
    joinedAt: nowIso(now)
  })
  pool.totalPeople += requestedPeople
  if (pool.totalPeople >= pool.capacity) pool.status = 'FULL'
  return snapshotPool(pool, now, { hasOpenPool })
}

const RELAY_DEMO_MEMBERS = ['Aarav · C-204', 'Meera · C-311', 'Kabir · C-402', 'You']

export function getLinkedFlexDropPool({ addressId, gateLabel, hostelBlock, now = new Date(), capacity = DEFAULT_CAPACITY, hasOpenPool }) {
  const pool = getOrCreatePool({ addressId, gateLabel, hostelBlock, now, capacity })
  if (pool.totalPeople === 0 && pool.status === 'OPEN') {
    RELAY_DEMO_MEMBERS.slice(0, Math.min(4, pool.capacity)).forEach((displayName, index) => {
      pool.participants.push({
        participantId: `relay-demo-${blockSlug(hostelBlock)}-${index + 1}`,
        displayName,
        people: 1,
        orderId: null,
        joinedAt: nowIso(now)
      })
    })
    pool.totalPeople = pool.participants.reduce((sum, participant) => sum + participant.people, 0)
  }
  return snapshotPool(pool, now, { hasOpenPool })
}

export function claimPoolPicker({ poolId, pickerName, hasOpenPool, now = new Date() } = {}) {
  const target = [...state().pools.values()].find((pool) => pool.poolId === poolId)
  if (!target) return null
  target.pickerName = String(pickerName || 'You (Primary Picker)').slice(0, 80)
  target.status = target.status === 'FULL' ? 'FULL' : 'PICKER_CLAIMED'
  target.pickerClaimedAt = nowIso(now)
  return snapshotPool(target, now, { hasOpenPool })
}

export function resetFlexDropPools() {
  state().pools.clear()
}

function relayState() { return state().relay }
function runnerKey(runner = {}) { return String(runner.runnerId || runner.id || runner.collegeEmail || '') }
function checksum(value) { return [...String(value)].reduce((sum, character) => sum + character.charCodeAt(0), 0) }
function deterministicOtp(value) { return String(1000 + (checksum(value) % 9000)) }
function isReadyForDrop(order) { return order.status === 'AT_GATE_READY_FOR_DROP' }
function runnerIsEligible(runner) {
  const email = String(runner.collegeEmail || '')
  return runner.collegeEmailVerified === true && Number(runner.completedOrdersCount) >= 3 && /@college\.edu$/i.test(email)
}

function normalizeOrder(order, now = Date.now()) {
  const orderId = String(order.orderId || order.relayOrderId || order.id)
  const deliveryOtp = String(order.deliveryOtp || order.recipientPin || deterministicOtp(orderId))
  const custodyType = order.custodyType === GUARD_CUSTODY_TYPE ? GUARD_CUSTODY_TYPE : (order.custodyType || 'POOL_RELAY')
  const isGuardCustody = custodyType === GUARD_CUSTODY_TYPE
  return {
    ...order,
    orderId,
    relayOrderId: orderId,
    orderReference: order.orderReference || orderId,
    recipientName: order.recipientName || 'Hostel resident',
    roomNumber: order.roomNumber || order.floor || order.wing || 'Hostel room',
    itemsSummary: order.itemsSummary || order.restaurantName || 'Sealed food bag',
    status: isGuardCustody ? GUARD_CUSTODY_STATUS : (order.status || 'AT_GATE_READY_FOR_DROP'),
    custodyType,
    deliveryOtp,
    recipientPin: deliveryOtp,
    bountyClaimed: order.bountyClaimed === true || order.awarded === true,
    arrivedAt: order.arrivedAt ? new Date(order.arrivedAt).toISOString() : nowIso(now),
    bagCount: Number(order.bagCount) || 1,
    collectionOtp: isGuardCustody ? String(order.collectionOtp || deterministicOtp(`${orderId}:collection`)) : order.collectionOtp,
    custodyOtp: order.custodyOtp || deterministicOtp(`${orderId}:custody`),
    rackSlot: isGuardCustody ? state().hostelPool.guardRackSlot : (order.rackSlot || state().hostelPool.guardRackSlot),
    custodyWarning: 'Only share the collection OTP with the Main Gate security guard.',
    restaurantName: order.restaurantName || 'Campus kitchen'
  }
}

export function seedRelayOrders(orders = [], now = Date.now()) {
  const current = relayState()
  if (current.seeded) return
  orders.forEach((order) => {
    const normalized = normalizeOrder(order, now)
    current.orders.set(normalized.orderId, normalized)
  })
  current.seeded = true
}

export function registerRelayOrder(order = {}, now = Date.now()) {
  const current = relayState()
  const normalized = normalizeOrder({ ...order, custodyType: 'POOL_RELAY', status: order.status || 'AT_GATE_READY_FOR_DROP' }, now)
  const existing = current.orders.get(normalized.orderId)
  if (existing) return { ...existing }
  current.orders.set(normalized.orderId, normalized)
  return { ...normalized }
}

export function getRelayOrder(orderId) {
  const order = relayState().orders.get(String(orderId || ''))
  return order ? { ...order } : null
}

export function markPoolRewardClaimed(orderId, now = Date.now()) {
  const order = relayState().orders.get(String(orderId || ''))
  if (!order) return null
  order.poolRewardClaimed = true
  order.poolRewardClaimedAt = nowIso(now)
  return { ...order }
}

export function resetRelayState() {
  state().relay = { orders: new Map(), runners: new Map(), seeded: false }
}

export function expireRelayOrders(now = Date.now()) {
  const current = relayState()
  for (const order of current.orders.values()) {
    if (isReadyForDrop(order) && now - new Date(order.arrivedAt).getTime() > CLAIM_WINDOW_MS) {
      order.status = GUARD_CUSTODY_STATUS
      order.custodyType = GUARD_CUSTODY_TYPE
      order.custodyAt = nowIso(now)
      order.collectionOtp = order.collectionOtp || deterministicOtp(`${order.orderId}:collection`)
      order.rackSlot = state().hostelPool.guardRackSlot
    }
    if (order.status === 'GATE_HANDOFF_VERIFIED' && order.slaExpiresAt && now > new Date(order.slaExpiresAt).getTime()) {
      order.status = 'SLA_BREACHED_FLAGGED'
      order.slaBreachedAt = nowIso(now)
    }
  }
}

function activeClaims(runnerId) {
  return [...relayState().orders.values()].filter((order) => order.runnerId === runnerId && ['CLAIMED_BY_RUNNER', 'GATE_HANDOFF_VERIFIED'].includes(order.status))
}

function walletFor(runnerId) {
  const current = relayState()
  if (!current.runners.has(runnerId)) current.runners.set(runnerId, { runnerId, balance: 0, ledger: [] })
  return current.runners.get(runnerId)
}

export function claimRelayOrders({ runner, orderIds, now = Date.now() }) {
  expireRelayOrders(now)
  const runnerId = runnerKey(runner)
  if (!runnerId || !runnerIsEligible(runner)) throw relayError('Runner must use a verified @college.edu account and have at least 3 completed orders', 403)
  if (!Array.isArray(orderIds) || !orderIds.length || orderIds.length > 2) throw relayError('A runner may claim one or two orders', 400)
  if (activeClaims(runnerId).length + orderIds.length > 2) throw relayError('Runner already has the maximum of two active bags', 409)
  const current = relayState()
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
  const current = relayState()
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

export function getRunnerWallet(runnerId) {
  const wallet = walletFor(String(runnerId || 'guest-runner'))
  return { ...wallet, ledger: wallet.ledger.map((entry) => ({ ...entry })) }
}

export function publicRelayOrder(order = {}) {
  const { deliveryOtp, recipientPin, collectionOtp, custodyOtp, ...safeOrder } = order
  return { ...safeOrder }
}

function publicPoolState(poolState) {
  if (!poolState) return null
  return {
    ...poolState,
    seededPoolOrders: Array.isArray(poolState.seededPoolOrders)
      ? poolState.seededPoolOrders.map(publicRelayOrder)
      : poolState.seededPoolOrders
  }
}

export function verifyDoorstepPin({ runner, relayOrderId, recipientPin, now = Date.now() }) {
  expireRelayOrders(now)
  const runnerId = runnerKey(runner)
  const order = relayState().orders.get(String(relayOrderId))
  if (!order || order.runnerId !== runnerId) throw relayError('Relay order is not assigned to this runner', 404)
  if (order.status === 'DELIVERED_PIN_VERIFIED') return { order: { ...order }, wallet: getRunnerWallet(runnerId), alreadyDelivered: true }
  if (!['CLAIMED_BY_RUNNER', 'GATE_HANDOFF_VERIFIED'].includes(order.status)) throw relayError('This relay bag is not ready for runner delivery', 409)
  if (order.status === 'GATE_HANDOFF_VERIFIED' && order.slaExpiresAt && now > new Date(order.slaExpiresAt).getTime()) throw relayError('The relay delivery window has expired', 409)
  if (String(order.deliveryOtp) !== String(recipientPin || '')) throw relayError('Delivery OTP is incorrect', 403)
  order.status = 'DELIVERED_PIN_VERIFIED'
  order.deliveredAt = nowIso(now)
  const wallet = walletFor(runnerId)
  let alreadyDelivered = false
  if (!order.bountyClaimed) {
    order.bountyClaimed = true
    order.awarded = true
    const amount = BOUNTY_PER_DROP * (Number(order.bagCount) || 1)
    wallet.balance += amount
    wallet.ledger.push({ id: `bounty-${order.orderId}`, orderId: order.orderId, amount, awardedAt: nowIso(now), reason: 'Verified hostel relay delivery' })
  } else {
    alreadyDelivered = true
  }
  return { order: { ...order }, wallet: { ...wallet, ledger: wallet.ledger.map((entry) => ({ ...entry })) }, alreadyDelivered }
}

export function verifyNeighborPoolOrder({ runner, relayOrderId, recipientPin, now = Date.now() }) {
  const runnerId = runnerKey(runner)
  if (!runnerId || !runnerIsEligible(runner)) throw relayError('Runner must use a verified @college.edu account and have at least 3 completed orders', 403)
  const order = relayState().orders.get(String(relayOrderId))
  if (!order) throw relayError('Relay order was not found', 404)
  if (isReadyForDrop(order)) claimRelayOrders({ runner, orderIds: [relayOrderId], now })
  const current = relayState().orders.get(String(relayOrderId))
  if (current.status === 'CLAIMED_BY_RUNNER') verifyGateHandoff({ runner, orderIds: [relayOrderId], sealPhotoConfirmed: true, now })
  return verifyDoorstepPin({ runner, relayOrderId, recipientPin, now })
}

export function createSecurityCustody({ orderId, orderReference, restaurantName, itemsSummary, recipientName, roomNumber, now = Date.now(), gateName = 'Main Gate #2 Security Cabin', guardName = 'Ramesh Kumar (Gate Duty)' }) {
  const current = relayState()
  const id = String(orderId || orderReference || `ORD-${Date.now()}`)
  const existing = current.orders.get(id)
  if (existing?.custodyType === GUARD_CUSTODY_TYPE) return { ...existing }
  const order = normalizeOrder({
    orderId: id,
    orderReference: orderReference || id,
    restaurantName,
    itemsSummary,
    recipientName,
    roomNumber,
    custodyType: GUARD_CUSTODY_TYPE,
    status: GUARD_CUSTODY_STATUS,
    collectionOtp: deterministicOtp(`${id}:collection`),
    rackSlot: state().hostelPool.guardRackSlot,
    gateName,
    guardName
  }, now)
  order.collectionVerified = false
  order.custodyAt = nowIso(now)
  current.orders.set(id, order)
  return { ...order }
}

export function verifySecurityCollection({ orderId, collectionOtp, now = Date.now() }) {
  const order = relayState().orders.get(String(orderId))
  if (!order || order.custodyType !== GUARD_CUSTODY_TYPE) throw relayError('Security custody order was not found', 404)
  if (order.status === GUARD_COLLECTION_STATUS && order.collectionVerified) return { order: { ...order }, alreadyCollected: true }
  if (String(order.collectionOtp) !== String(collectionOtp || '')) throw relayError('Collection OTP is incorrect', 403)
  order.status = GUARD_COLLECTION_STATUS
  order.collectionVerified = true
  order.collectedAt = nowIso(now)
  return { order: { ...order }, alreadyCollected: false }
}

export function simulateGateArrival({ relayOrderId, now = Date.now() }) {
  const order = relayState().orders.get(String(relayOrderId))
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
  const orders = [...relayState().orders.values()].filter((order) => !block || !order.block || order.block === block || order.custodyType === GUARD_CUSTODY_TYPE)
  const opportunities = orders.filter((order) => isReadyForDrop(order) && order.custodyType === 'POOL_RELAY')
  const runnerOrders = runnerId ? orders.filter((order) => order.runnerId === String(runnerId) && ['CLAIMED_BY_RUNNER', 'GATE_HANDOFF_VERIFIED'].includes(order.status)) : []
  const custodyOrders = orders.filter((order) => order.custodyType === GUARD_CUSTODY_TYPE)
  return {
    orders: orders.map(publicRelayOrder),
    opportunities: opportunities.map(publicRelayOrder),
    runnerOrders: runnerOrders.map(publicRelayOrder),
    custodyOrders: custodyOrders.map(publicRelayOrder),
    wallet: getRunnerWallet(runnerId),
    unitEconomics: relayUnitEconomics(orders.filter((order) => order.status === 'DELIVERED_PIN_VERIFIED')),
    hostelPoolState: publicPoolState(poolState),
    hasOpenPool: poolState?.hasOpenPool === true
  }
}

export { BOUNTY_PER_DROP, GUARD_CUSTODY_STATUS, GUARD_COLLECTION_STATUS, GUARD_CUSTODY_TYPE }

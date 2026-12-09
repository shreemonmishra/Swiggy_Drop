const SLOT_MS = 15 * 60 * 1000
const DEFAULT_CAPACITY = 6
const pools = new Map()
let configuredHostelPool = {
  hostelBlock: 'Hostel Block B',
  gateName: 'Main Gate #2 Security Cabin',
  guardName: 'Ramesh Kumar (Gate Duty)',
  targetCapacity: DEFAULT_CAPACITY,
  deliveryFeeWaived: 35,
  bountyPerDrop: 25,
  hasOpenPool: true,
  poolWindowMinutes: 15
}

export function configureHostelPoolState(nextState = {}) {
  configuredHostelPool = {
    ...configuredHostelPool,
    ...nextState,
    targetCapacity: Math.max(1, Number(nextState.targetCapacity || configuredHostelPool.targetCapacity || DEFAULT_CAPACITY)),
    poolWindowMinutes: Math.max(1, Number(nextState.poolWindowMinutes || configuredHostelPool.poolWindowMinutes || 15))
  }
}

export function getHostelPoolState() {
  return { ...configuredHostelPool }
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

function slotFor(date = new Date()) {
  const slotStartMs = Math.floor(date.getTime() / SLOT_MS) * SLOT_MS
  return {
    slotStartMs,
    slotEndMs: slotStartMs + SLOT_MS,
    slotId: `flex-${slotStartMs}`
  }
}

function cleanPeople(value) {
  const people = Math.floor(Number(value))
  return Number.isFinite(people) && people > 0 ? people : 1
}

function blockSlug(value = '') {
  return String(value).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'campus'
}

function makePool({ addressId, gateLabel, hostelBlock, now = new Date(), capacity = DEFAULT_CAPACITY, scheduledSlot = 'NOW' }) {
  const slot = slotFor(now)
  const normalizedScheduledSlot = normalizeScheduledSlot(scheduledSlot)
  return {
    poolId: `pool_${blockSlug(hostelBlock || gateLabel)}`,
    poolType: '15-Min FlexDrop Gate Batch',
    hostelBlock: hostelBlock || gateLabel || 'Campus Gate',
    addressId,
    gateLabel: gateLabel || 'Hostel Block B Main Gate',
    scheduledSlot: normalizedScheduledSlot,
    scheduledSlotLabel: scheduledSlotLabel(normalizedScheduledSlot),
    slotStart: new Date(slot.slotStartMs).toISOString(),
    slotEnd: new Date(slot.slotEndMs).toISOString(),
    capacity,
    participants: [],
    totalPeople: 0,
    status: 'OPEN',
    deliveryFee: 0,
    createdAt: new Date(now).toISOString()
  }
}

function poolKey({ addressId, hostelBlock, gateLabel, slotId }) {
  return `${addressId}:${blockSlug(hostelBlock || gateLabel)}:${slotId}`
}

function getOrCreatePool({ addressId, gateLabel, hostelBlock, now = new Date(), capacity = DEFAULT_CAPACITY, scheduledSlot = 'NOW' }) {
  if (!addressId) throw new Error('A resolved addressId is required for FlexDrop')
  const slot = slotFor(now)
  const key = poolKey({ addressId, hostelBlock, gateLabel, slotId: slot.slotId })
  let pool = pools.get(key)
  if (!pool) {
    pool = makePool({ addressId, gateLabel, hostelBlock, now, capacity, scheduledSlot })
    pools.set(key, pool)
  }
  return pool
}

export function getFlexDropPool({ addressId, gateLabel, hostelBlock, now = new Date(), capacity = DEFAULT_CAPACITY, scheduledSlot = 'NOW' }) {
  return snapshotPool(getOrCreatePool({ addressId, gateLabel, hostelBlock, now, capacity, scheduledSlot }), now)
}

export function joinFlexDrop({ addressId, gateLabel, hostelBlock, participantId, displayName, people = 1, orderId = null, scheduledSlot = 'NOW', now = new Date() }) {
  const pool = getOrCreatePool({ addressId, gateLabel, hostelBlock, now, scheduledSlot })
  const requestedPeople = cleanPeople(people)
  const existing = pool.participants.find((participant) => participant.participantId === String(participantId))
  if (existing) return snapshotPool(pool, now)
  if (configuredHostelPool.hasOpenPool === false || new Date(pool.slotEnd).getTime() <= new Date(now).getTime()) {
    const error = new Error('There is no open hostel pool right now')
    error.status = 409
    throw error
  }
  if (pool.totalPeople + requestedPeople > pool.capacity) {
    const error = new Error('This FlexDrop batch is full')
    error.status = 409
    throw error
  }
  pool.participants.push({
    participantId: String(participantId),
    displayName: String(displayName || 'Campus group').slice(0, 80),
    people: requestedPeople,
    orderId,
    joinedAt: new Date(now).toISOString()
  })
  pool.totalPeople += requestedPeople
  if (pool.totalPeople >= pool.capacity) pool.status = 'FULL'
  return snapshotPool(pool, now)
}

const RELAY_DEMO_MEMBERS = ['Aarav · C-204', 'Meera · C-311', 'Kabir · C-402', 'You']

export function getLinkedFlexDropPool({ addressId, gateLabel, hostelBlock, now = new Date(), capacity = DEFAULT_CAPACITY }) {
  const pool = getOrCreatePool({ addressId, gateLabel, hostelBlock, now, capacity })
  if (pool.totalPeople === 0 && pool.status === 'OPEN') {
    RELAY_DEMO_MEMBERS.slice(0, Math.min(4, pool.capacity)).forEach((displayName, index) => {
      pool.participants.push({
        participantId: `relay-demo-${blockSlug(hostelBlock)}-${index + 1}`,
        displayName,
        people: 1,
        orderId: null,
        joinedAt: new Date(now).toISOString()
      })
    })
    pool.totalPeople = pool.participants.reduce((sum, participant) => sum + participant.people, 0)
  }
  return snapshotPool(pool, now)
}

export function resetFlexDropPools() {
  pools.clear()
}

export function snapshotPool(pool, now = new Date()) {
  const poolClosesAt = new Date(pool.slotEnd).getTime()
  const remaining = Math.max(0, poolClosesAt - new Date(now).getTime())
  const configuredOpen = configuredHostelPool.hasOpenPool !== false
  const status = configuredOpen && remaining > 0 && pool.status !== 'FULL' ? pool.status : configuredOpen && pool.status === 'FULL' ? 'FULL' : 'CLOSED'
  const canJoinOrAdd = configuredOpen && remaining > 0 && status === 'OPEN' && pool.totalPeople < pool.capacity
  return {
    ...pool,
    hostelBlock: pool.hostelBlock || configuredHostelPool.hostelBlock,
    gateName: pool.gateLabel || configuredHostelPool.gateName,
    guardName: configuredHostelPool.guardName,
    status,
    deliveryFeeWaived: configuredHostelPool.deliveryFeeWaived,
    bountyPerDrop: configuredHostelPool.bountyPerDrop,
    hasOpenPool: configuredOpen && remaining > 0,
    closesAt: pool.slotEnd,
    poolClosesAt,
    targetCapacity: pool.capacity,
    participantsCount: pool.totalPeople,
    poolRemainingMs: remaining,
    canJoinOrAdd,
    participants: pool.participants.map((participant) => ({ ...participant }))
  }
}

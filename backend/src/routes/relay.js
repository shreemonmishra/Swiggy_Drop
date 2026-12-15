import { Router } from 'express'
import { callSwiggyMCP, getSimulationFixtures, resolveHostelAddress } from '../lib/mcp-client.js'
import {
  claimRelayOrders,
  configureHostelPoolState,
  getHostelPoolState,
  getLinkedFlexDropPool,
  getRelaySnapshot,
  seedRelayOrders,
  verifyDoorstepPin,
  verifyGateHandoff,
  verifyNeighborPoolOrder,
  verifySecurityCollection
} from '../lib/pool-relay-engine.js'

const router = Router()

function runnerFrom(body = {}) {
  return body.runner || {
    runnerId: body.runnerId,
    collegeEmail: body.collegeEmail,
    collegeEmailVerified: body.collegeEmailVerified,
    completedOrdersCount: body.completedOrdersCount
  }
}

async function ensureSeeded() {
  const fixtures = await getSimulationFixtures()
  const fixturePool = fixtures.hostelPoolState || {}
  configureHostelPoolState(fixturePool)
  seedRelayOrders(fixturePool.seededPoolOrders || [])
  return fixtures
}

function poolStateFor(fixtures, req) {
  const fixturePool = fixtures.hostelPoolState || {}
  const requested = req.query.hasOpenPool ?? req.body?.hasOpenPool
  const hasOpenPool = requested === undefined ? fixturePool.hasOpenPool !== false : String(requested) === 'true'
  configureHostelPoolState({ ...fixturePool, hasOpenPool })
  return getHostelPoolState()
}

async function snapshotFor(req, fixtures, address) {
  const poolState = poolStateFor(fixtures, req)
  const pool = getLinkedFlexDropPool({
    addressId: address.addressId,
    gateLabel: poolState.gateName || address.label,
    hostelBlock: poolState.hostelBlock,
    capacity: poolState.targetCapacity
  })
  const mergedPool = { ...pool, ...poolState, poolId: pool.poolId, slotStart: pool.slotStart, slotEnd: pool.slotEnd, closesAt: pool.closesAt, poolRemainingMs: pool.poolRemainingMs, participants: pool.participants, participantsCount: pool.participantsCount, canJoinOrAdd: pool.canJoinOrAdd, status: pool.status }
  return getRelaySnapshot({ runnerId: req.query.runnerId || req.body?.runnerId, poolState: mergedPool })
}

router.get('/', async (req, res, next) => {
  try {
    const fixtures = await ensureSeeded()
    const address = await resolveHostelAddress('food')
    const snapshotBefore = await snapshotFor(req, fixtures, address)
    const statusResults = await Promise.all(snapshotBefore.orders.map((order) => callSwiggyMCP('food', 'get_food_delivery_status', { orderReference: order.orderReference, addressId: address.addressId })))
    const snapshot = await snapshotFor(req, fixtures, address)
    res.json({
      ok: true,
      ...snapshot,
      addressId: address.addressId,
      addressLabel: address.label,
      degraded: Boolean(address.degraded || statusResults.some((result) => result.degraded)),
      traces: [address.trace, ...statusResults.map((result) => result.trace)].filter(Boolean),
      fixtureCount: fixtures.hostelPoolState?.seededPoolOrders?.length || 0
    })
  } catch (error) {
    next(error)
  }
})

router.post('/', async (req, res, next) => {
  try {
    const fixtures = await ensureSeeded()
    const address = await resolveHostelAddress('food')
    const action = String(req.body.action || '').toUpperCase()
    const runner = runnerFrom(req.body)
    let result
    if (action === 'CLAIM_ORDERS') result = { orders: claimRelayOrders({ runner, orderIds: req.body.orderIds }) }
    else if (action === 'VERIFY_GATE_HANDOFF') result = { orders: verifyGateHandoff({ runner, orderIds: req.body.orderIds, batchHandoffOtp: req.body.batchHandoffOtp, sealPhotoConfirmed: req.body.sealPhotoConfirmed }) }
    else if (action === 'VERIFY_DOORSTEP_PIN') result = verifyDoorstepPin({ runner, relayOrderId: req.body.relayOrderId, recipientPin: req.body.recipientPin })
    else if (action === 'VERIFY_NEIGHBOR_OTP') result = verifyNeighborPoolOrder({ runner, relayOrderId: req.body.relayOrderId, recipientPin: req.body.recipientPin })
    else if (action === 'VERIFY_SECURITY_COLLECTION') result = verifySecurityCollection({ orderId: req.body.orderId || req.body.relayOrderId, collectionOtp: req.body.collectionOtp || req.body.recipientPin })
    else return res.status(400).json({ message: 'Unsupported relay action' })
    const snapshot = await snapshotFor(req, fixtures, address)
    res.json({ ok: true, action, ...result, ...snapshot, addressId: address.addressId, addressLabel: address.label, degraded: address.degraded, traces: [address.trace].filter(Boolean) })
  } catch (error) {
    if (error.status) return res.status(error.status).json({ ok: false, message: error.message })
    next(error)
  }
})

export default router

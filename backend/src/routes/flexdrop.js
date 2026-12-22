import { Router } from 'express'
import { requireAuth } from '../middleware/auth.js'
import { getSimulationFixtures, resolveHostelAddress } from '../lib/mcp-client.js'
import { configureHostelPoolState, getFlexDropPool, getHostelPoolState, joinFlexDrop } from '../lib/pool-relay-engine.js'

const router = Router()

async function configureFromFixtures(req) {
  const fixtures = await getSimulationFixtures()
  const fixturePool = fixtures.hostelPoolState || {}
  const requested = req.query?.hasOpenPool ?? req.body?.hasOpenPool
  const configuredOpen = fixturePool.hasOpenPool !== false
  const hasOpenPool = requested === false || String(requested).toLowerCase() === 'false' ? false : configuredOpen
  configureHostelPoolState(fixturePool)
  return { ...getHostelPoolState(), hasOpenPool }
}

function economics(pool) {
  return { riderMinutesSaved: pool.totalPeople * 14, deliveryCostDelta: -(pool.totalPeople * 24), aovLift: pool.totalPeople * 180, netMarginDelta: pool.totalPeople * 37 }
}

router.get('/', async (req, res, next) => {
  try {
    const hostelPool = await configureFromFixtures(req)
    const address = await resolveHostelAddress()
    const pool = getFlexDropPool({ addressId: address.addressId, gateLabel: hostelPool.gateName || address.label, hostelBlock: hostelPool.hostelBlock, capacity: hostelPool.targetCapacity, hasOpenPool: hostelPool.hasOpenPool })
    res.json({ pool, hostelPoolState: hostelPool, degraded: address.degraded, addressId: address.addressId, addressLabel: address.label, traces: [address.trace].filter(Boolean), unitEconomics: economics(pool) })
  } catch (error) { next(error) }
})

router.post('/', requireAuth, async (req, res, next) => {
  try {
    const hostelPool = await configureFromFixtures(req)
    const address = await resolveHostelAddress()
    const pool = joinFlexDrop({ addressId: address.addressId, gateLabel: hostelPool.gateName || address.label, hostelBlock: hostelPool.hostelBlock, participantId: req.user.id, displayName: req.user.name || 'Campus group', people: req.body.people, orderId: undefined, capacity: hostelPool.targetCapacity, hasOpenPool: hostelPool.hasOpenPool })
    res.status(201).json({ pool, hostelPoolState: hostelPool, degraded: address.degraded, addressId: address.addressId, addressLabel: address.label, deliveryFee: 0, traces: [address.trace].filter(Boolean), unitEconomics: economics(pool) })
  } catch (error) { res.status(error.status || 400).json({ message: error.message || 'Unable to join FlexDrop' }) }
})

export default router

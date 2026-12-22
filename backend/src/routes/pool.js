import { Router } from 'express'
import { requireAuth } from '../middleware/auth.js'
import { getSimulationFixtures, resolveHostelAddress } from '../lib/mcp-client.js'
import {
  claimPoolPicker,
  configureHostelPoolState,
  getFlexDropPool,
  getHostelPoolState,
  joinFlexDrop
} from '../lib/pool-relay-engine.js'

const router = Router()

async function livePool(req) {
  const fixtures = await getSimulationFixtures()
  const fixturePool = fixtures.hostelPoolState || {}
  const requested = req.query?.hasOpenPool ?? req.body?.hasOpenPool
  configureHostelPoolState(fixturePool)
  const address = await resolveHostelAddress('food')
  const configuredOpen = fixturePool.hasOpenPool !== false
  const hostelPoolState = {
    ...getHostelPoolState(),
    hasOpenPool: requested === false || String(requested).toLowerCase() === 'false' ? false : configuredOpen
  }
  const pool = getFlexDropPool({
    addressId: address.addressId,
    gateLabel: hostelPoolState.gateName || address.label,
    hostelBlock: hostelPoolState.hostelBlock,
    capacity: hostelPoolState.targetCapacity,
    hasOpenPool: hostelPoolState.hasOpenPool
  })
  return { fixtures, address, hostelPoolState, pool }
}

router.get('/', async (req, res, next) => {
  try {
    const { address, hostelPoolState, pool } = await livePool(req)
    res.json({
      ok: true,
      pool,
      pools: [pool],
      hostelPoolState,
      addressId: address.addressId,
      addressLabel: address.label,
      degraded: address.degraded,
      traces: [address.trace].filter(Boolean),
      unitEconomics: { riderMinutesSaved: pool.totalPeople * 14, deliveryCostDelta: -(pool.totalPeople * 24), aovLift: pool.totalPeople * 180, netMarginDelta: pool.totalPeople * 37 }
    })
  } catch (error) { next(error) }
})

router.post('/join-or-create', requireAuth, async (req, res, next) => {
  try {
    const { address, hostelPoolState } = await livePool(req)
    const pool = joinFlexDrop({
      addressId: address.addressId,
      gateLabel: hostelPoolState.gateName || address.label,
      hostelBlock: hostelPoolState.hostelBlock,
      participantId: req.user.id,
      displayName: req.user.name || 'Campus group',
      people: req.body?.people,
      orderId: undefined,
      capacity: hostelPoolState.targetCapacity,
      hasOpenPool: hostelPoolState.hasOpenPool
    })
    res.status(req.body?.mode === 'create' ? 201 : 200).json({ ok: true, pool, hostelPoolState, addressId: address.addressId, addressLabel: address.label, deliveryFee: 0, degraded: address.degraded, traces: [address.trace].filter(Boolean) })
  } catch (error) { next(error) }
})

router.post('/:poolId/claim-picker', requireAuth, async (req, res, next) => {
  try {
    const { hostelPoolState } = await livePool(req)
    const pool = claimPoolPicker({ poolId: req.params.poolId, pickerName: req.user.name || 'You (Primary Picker)', hasOpenPool: hostelPoolState.hasOpenPool })
    if (!pool) return res.status(404).json({ ok: false, message: 'Hostel pool was not found' })
    res.json({ ok: true, pool })
  } catch (error) { next(error) }
})

export default router

import { Router } from 'express'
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
  const hostelPoolState = {
    ...getHostelPoolState(),
    hasOpenPool: requested === undefined ? fixturePool.hasOpenPool !== false : String(requested) === 'true'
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

router.post('/join-or-create', async (req, res, next) => {
  try {
    const { address, hostelPoolState } = await livePool(req)
    const pool = joinFlexDrop({
      addressId: address.addressId,
      gateLabel: hostelPoolState.gateName || address.label,
      hostelBlock: hostelPoolState.hostelBlock,
      participantId: req.body?.participantId || req.user?.id || 'campus-student',
      displayName: req.body?.displayName || req.user?.name || 'Campus group',
      people: req.body?.people,
      orderId: req.body?.orderId,
      capacity: hostelPoolState.targetCapacity,
      hasOpenPool: hostelPoolState.hasOpenPool
    })
    res.status(req.body?.mode === 'create' ? 201 : 200).json({ ok: true, pool, hostelPoolState, addressId: address.addressId, addressLabel: address.label, deliveryFee: 0, degraded: address.degraded, traces: [address.trace].filter(Boolean) })
  } catch (error) { next(error) }
})

router.post('/:poolId/claim-picker', async (req, res, next) => {
  try {
    const { hostelPoolState } = await livePool(req)
    const pool = claimPoolPicker({ poolId: req.params.poolId, pickerName: req.body?.pickerName || 'You (Primary Picker)', hasOpenPool: hostelPoolState.hasOpenPool })
    if (!pool) return res.status(404).json({ ok: false, message: 'Hostel pool was not found' })
    res.json({ ok: true, pool })
  } catch (error) { next(error) }
})

export default router

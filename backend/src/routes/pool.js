import { Router } from 'express'
import { optionalAuth } from '../middleware/auth.js'

const router = Router()

const pools = [
  {
    poolId: 'POOL-GATE2-B',
    label: 'Main Gate #2 · Hostel Block B',
    slotsFilled: 2,
    targetCapacity: 3,
    etaMins: 5,
    status: 'OPEN',
    pickerName: null,
    riderHandoverOtp: '4829',
    orderIds: ['ORD-POOL-8821', 'ORD-POOL-8824']
  },
  {
    poolId: 'POOL-TECH-A',
    label: 'Tech Park Tower A · Lobby Desk',
    slotsFilled: 1,
    targetCapacity: 3,
    etaMins: 5,
    status: 'OPEN',
    pickerName: null,
    riderHandoverOtp: '4829',
    orderIds: ['ORD-POOL-9102']
  },
  {
    poolId: 'POOL-LIB-01',
    label: 'Library Atrium · Drop Point',
    slotsFilled: 1,
    targetCapacity: 3,
    etaMins: 5,
    status: 'OPEN',
    pickerName: null,
    riderHandoverOtp: '4829',
    orderIds: ['ORD-POOL-9205']
  }
]

router.get('/', (_req, res) => {
  res.json({ ok: true, pools })
})

router.post('/join-or-create', optionalAuth, (req, res) => {
  const { mode = 'join', poolId, label = 'Workspace / Hostel Drop Point', orderId } = req.body || {}
  if (mode === 'create') {
    const created = {
      poolId: `POOL-${Date.now().toString(36).toUpperCase()}`,
      label,
      slotsFilled: 1,
      targetCapacity: 3,
      etaMins: 5,
      status: 'OPEN',
      pickerName: null,
      riderHandoverOtp: '4829',
      orderIds: orderId ? [orderId] : [`ORD-POOL-${Date.now().toString().slice(-4)}`]
    }
    pools.unshift(created)
    return res.status(201).json({ ok: true, pool: created })
  }

  const target = pools.find((p) => p.poolId === poolId) || pools[0]
  if (target && target.slotsFilled < target.targetCapacity) {
    target.slotsFilled += 1
    if (orderId && !target.orderIds.includes(orderId)) target.orderIds.push(orderId)
  }
  return res.json({ ok: true, pool: target })
})

router.post('/:poolId/claim-picker', optionalAuth, (req, res) => {
  const target = pools.find((p) => p.poolId === req.params.poolId)
  const pickerName = req.body?.pickerName || req.user?.name || 'You (Primary Picker)'
  if (target) {
    target.pickerName = pickerName
    target.status = 'PICKER_CLAIMED'
  }
  res.json({
    ok: true,
    pool: target || {
      poolId: req.params.poolId,
      label: 'Main Gate #2 · Hostel Block B',
      pickerName,
      status: 'PICKER_CLAIMED',
      riderHandoverOtp: '4829'
    }
  })
})

export default router

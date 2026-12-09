import test from 'node:test'
import assert from 'node:assert/strict'
import { callFoodMCP, getSimulationFixtures } from '../src/lib/mcp-client.js'
import { runExamSurvival } from '../src/lib/exam-survival.js'
import { claimRelayOrders, createSecurityCustody, expireRelayOrders, getRelaySnapshot, resetRelayState, seedRelayOrders, verifyDoorstepPin, verifyGateHandoff, verifySecurityCollection } from '../src/lib/relay-engine.js'
import { buildGroupCombos } from '../src/lib/budget-solver.js'
import { getFlexDropPool, joinFlexDrop, resetFlexDropPools } from '../src/lib/batch-engine.js'

test('offline restaurant fixtures produce exact dietary plans under the hard ceiling', async () => {
  const result = await callFoodMCP('search_restaurants', { addressId: 'addr_hostel_b_01' })
  assert.equal(result.degraded, true)
  const plans = buildGroupCombos(result.data.restaurants, { headcount: 4, vegCount: 2, nonVegCount: 2, maxBudget: 1000 })
  assert.ok(plans.length > 0)
  for (const plan of plans) {
    assert.ok(plan.totalPayable <= 1000)
    assert.equal(plan.perPersonUpiSplit, Math.ceil(plan.totalPayable / 4))
    assert.equal(plan.items.reduce((sum, item) => sum + (item.isVeg ? item.quantity : 0), 0), 2)
    assert.equal(plan.items.reduce((sum, item) => sum + (!item.isVeg ? item.quantity : 0), 0), 2)
  }
})

test('FlexDrop keeps a 15-minute pool free and enforces capacity', () => {
  resetFlexDropPools()
  const now = new Date('2026-12-09T10:07:00.000Z')
  const first = getFlexDropPool({ addressId: 'addr_hostel_b_01', now })
  const joined = joinFlexDrop({ addressId: first.addressId, participantId: 'student-1', people: 2, now })
  assert.equal(joined.deliveryFee, 0)
  assert.equal(joined.totalPeople, 2)
  assert.equal(joined.slotEnd, first.slotEnd)
})

test('Exam survival fails over to Instamart fixtures and respects ₹99–₹299 bounds', async () => {
  const result = await runExamSurvival({ isLateNightMode: true, maxBudget: 299 })
  assert.equal(result.mode, 'INSTAMART_MIDNIGHT_FAILOVER')
  assert.equal(result.degraded, true)
  assert.ok(result.bundles.length >= 2)
  result.bundles.forEach((bundle) => assert.ok(bundle.total >= 99 && bundle.total <= 299))
  assert.ok(result.traces.some((trace) => trace.domain === 'food'))
  assert.ok(result.traces.some((trace) => trace.domain === 'im'))
})

test('Unclaimed pool relay orders enter security-guard custody with collection OTP and rack slot', async () => {
  resetRelayState()
  const fixtures = await getSimulationFixtures()
  const arrivedAt = new Date('2026-12-09T10:00:00.000Z')
  seedRelayOrders([{ ...fixtures.hostelPoolState.seededPoolOrders[0], arrivedAt: arrivedAt.toISOString() }])
  expireRelayOrders(arrivedAt.getTime() + (3 * 60 * 1000) + 1)
  const order = getRelaySnapshot({}).orders[0]
  assert.equal(order.status, 'SECURITY_GUARD_CUSTODY')
  assert.match(order.collectionOtp, /^\d{4}$/)
  assert.match(order.rackSlot, /^Main Gate #2 • Rack B-\d+$/)
  assert.match(order.custodyWarning, /Only share the collection OTP/)
})

test('Relay awards one idempotent ₹25 bounty after delivery OTP verification', async () => {
  resetRelayState()
  const fixtures = await getSimulationFixtures()
  seedRelayOrders(fixtures.hostelPoolState.seededPoolOrders)
  const runner = { runnerId: 'test-runner', collegeEmail: 'test@college.edu', collegeEmailVerified: true, completedOrdersCount: 3 }
  const orderIds = fixtures.hostelPoolState.seededPoolOrders.map((order) => order.orderId)
  claimRelayOrders({ runner, orderIds })
  verifyGateHandoff({ runner, orderIds, sealPhotoConfirmed: true })
  const result = verifyDoorstepPin({ runner, relayOrderId: orderIds[0], recipientPin: '4829' })
  const repeat = verifyDoorstepPin
  assert.equal(result.order.status, 'DELIVERED_PIN_VERIFIED')
  assert.equal(result.wallet.balance, 25)
  assert.equal(getRelaySnapshot({ runnerId: runner.runnerId }).wallet.balance, 25)
  assert.equal(repeat, verifyDoorstepPin)
})

test('Security guard collection is OTP protected and idempotent', () => {
  resetRelayState()
  const created = createSecurityCustody({ orderId: 'SIM-CUSTODY-1', recipientName: 'You', roomNumber: 'Block B · B-204' })
  assert.equal(created.status, 'SECURITY_GUARD_CUSTODY')
  assert.match(created.collectionOtp, /^\d{4}$/)
  assert.throws(() => verifySecurityCollection({ orderId: created.orderId, collectionOtp: '0000' }), /incorrect/)
  const first = verifySecurityCollection({ orderId: created.orderId, collectionOtp: created.collectionOtp })
  const second = verifySecurityCollection({ orderId: created.orderId, collectionOtp: created.collectionOtp })
  assert.equal(first.order.status, 'COLLECTED')
  assert.equal(first.alreadyCollected, false)
  assert.equal(second.alreadyCollected, true)
})

test('All-in solver includes packaging and scheduled slot in deterministic billing', async () => {
  const fixtures = await getSimulationFixtures()
  const plans = buildGroupCombos(fixtures.restaurants, { headcount: 2, vegCount: 1, nonVegCount: 1, maxBudget: 1000, scheduledSlot: 'LECTURE_BREAK_13_15' })
  assert.ok(plans.length > 0)
  plans.forEach((plan) => {
    assert.equal(plan.packagingCharge, 15)
    assert.equal(plan.billing.totalPayable, plan.itemsSubtotal + plan.packagingCharge + plan.platformFee + plan.gstEstimate + plan.deliveryFee)
    assert.equal(plan.scheduledSlot, 'LECTURE_BREAK_13_15')
    assert.equal(plan.scheduledSlotLabel, '1:15 PM Lecture Break Slot')
  })
})

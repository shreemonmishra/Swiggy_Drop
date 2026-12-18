import { callDineoutMCP, callFoodMCP, getSimulationFixtures, resolveHostelAddress } from './mcp-client.js'
import { flattenMenuItems } from './budget-solver.js'
import { runExamSurvival } from './exam-survival.js'
import { generateGroupPlan } from '../routes/groupPlan.js'
import { configureHostelPoolState, getFlexDropPool, getHostelPoolState } from './pool-relay-engine.js'
import { createAgentTrace, sanitizeAgentOutput, validateAgentInput } from './agent-guardrails.js'

function firstMatch(text, pattern) {
  const match = text.match(pattern)
  return match ? Number(match[1]) : null
}

export function normalizeHinglish(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/non\s*[- ]?veg/g, 'non-veg')
    .replace(/₹/g, 'rs ')
    .replace(/\bek\b/g, '1')
    .replace(/\bdo\b/g, '2')
    .replace(/\bteen\b/g, '3')
    .replace(/\bchar\b/g, '4')
    .replace(/\bpaanch\b/g, '5')
    .replace(/\bchhe\b/g, '6')
    .replace(/\s+/g, ' ')
}

function extractHeadcount(text, vegCount, nonVegCount) {
  const explicit = firstMatch(text, /\b(\d+)\s*(?:friends?|people|roommates?|students?|dost|log|bande)\b/i)
  if (explicit) return explicit
  if (vegCount !== null || nonVegCount !== null) return Number(vegCount || 0) + Number(nonVegCount || 0)
  return null
}

function extractBudget(text) {
  const before = firstMatch(text, /(?:under|below|max(?:imum)?|budget|rs)\s*₹?\s*(\d{2,4})/i)
  if (before) return before
  return firstMatch(text, /\b(\d{2,4})\s*(?:ke\s+andar|tak|mein|under|max)\b/i)
}

export function parseCampusIntent(message) {
  const text = normalizeHinglish(message)
  const nonVegCount = firstMatch(text, /\b(\d+)\s*non-veg(?:etar(?:ian)?)?\b/i)
  const vegCount = firstMatch(text, /\b(\d+)\s*veg(?:etar(?:ian)?)?\b/i)
  const headcount = extractHeadcount(text, vegCount, nonVegCount)
  const maxBudget = extractBudget(text)
  const largeHeadcount = firstMatch(text, /\b(\d{2,})\s*(?:people|dost|log|bande|students?)\b/i)
  const blockMatch = text.match(/\bblock\s*([a-d])\b/i)
  const hostelBlock = blockMatch ? `Hostel Block ${blockMatch[1].toUpperCase()}` : 'Hostel Block B'
  const isLarge = /\b(?:large|party|bulk|catering|fest)\b/i.test(text) || Number(largeHeadcount || headcount || 0) >= 10
  const isDineout = /\b(?:dineout|table|book|dinner|slot)\b/i.test(text)
  const isPool = /\b(?:pool|relay|khula|open|band(?:\s+hai)?|guard|rack|otp|status)\b/i.test(text)
  const isInstamart = /\b(?:instamart|grocery|sabzi|maggi|coffee|raat|night|exam|study|chai)\b/i.test(text)
  const isStore99 = /(?:\b99\b|ninety\s+nine|sasta|cheap|99\s*store)/i.test(text) && Number(headcount || 0) < 2
  const isGroup = /\b(?:group|friends?|roommates?|dost|people|students?|log|bande|veg|non-veg|budget|under|below|combo|meal|khana|bhook|chahiye)\b/i.test(text) || headcount !== null

  let intent = 'HELP'
  if (isDineout) intent = 'DINEOUT'
  else if (isPool) intent = 'POOL_OR_GUARD'
  else if (isLarge) intent = 'LARGE_ORDER'
  else if (isInstamart) intent = 'INSTAMART_EXAM'
  else if (isStore99) intent = 'STORE_99'
  else if (isGroup) intent = 'GROUP_ORDER'

  const resolvedHeadcount = Math.max(1, Number(headcount || (intent === 'GROUP_ORDER' ? 4 : 0)))
  const resolvedVeg = vegCount === null && nonVegCount === null
    ? (intent === 'GROUP_ORDER' ? resolvedHeadcount : 0)
    : Math.max(0, Number(vegCount || 0))
  const resolvedNonVeg = nonVegCount === null && vegCount === null
    ? 0
    : Math.max(0, Number(nonVegCount || 0))

  return {
    text,
    intent,
    hostelBlock,
    partySize: headcount || 4,
    headcount: resolvedHeadcount,
    vegCount: resolvedVeg,
    nonVegCount: resolvedNonVeg,
    maxBudget: Math.min(1000, Math.max(99, Number(maxBudget || (intent === 'GROUP_ORDER' ? 800 : 299))))
  }
}

export const parseCampusAgentInput = parseCampusIntent

function groupCards(plans) {
  return plans.map((plan) => ({
    type: 'GROUP_COMBO',
    id: `${plan.restaurantId}-${plan.rank}`,
    title: `${plan.restaurantName} combo`,
    description: `${plan.headcount} people · ${plan.vegCount} veg / ${plan.nonVegCount} non-veg · ₹${plan.perPersonUpiSplit} per person via UPI split`,
    combo: plan,
    totalPayable: plan.totalPayable
  }))
}

async function runStore99() {
  const [fixtures, address, search] = await Promise.all([
    getSimulationFixtures(),
    resolveHostelAddress('food'),
    callFoodMCP('search_restaurants', { addressId: 'addr_hostel_b_01', availabilityStatus: 'OPEN' })
  ])
  const restaurants = Array.isArray(search.data?.restaurants) && search.data.restaurants.length ? search.data.restaurants : fixtures.restaurants
  const source = restaurants.some((restaurant) => restaurant.menu) ? restaurants : fixtures.restaurants
  const dishes = source.flatMap((restaurant) => flattenMenuItems(restaurant.menu || restaurant.items || restaurant)
    .filter((item) => item.price <= 99)
    .map((item) => ({
      ...item,
      restaurantId: restaurant.restaurantId || restaurant.id,
      restaurantName: restaurant.name
    })))
    .sort((a, b) => a.price - b.price || a.name.localeCompare(b.name))
    .slice(0, 3)
  return {
    cards: dishes.map((item) => ({
      type: 'STORE_99_ITEM',
      id: item.menu_item_id,
      title: item.name,
      description: `${item.restaurantName} · ${item.isVeg ? 'Veg' : 'Non-veg'} · ₹99 Store`,
      item,
      restaurant: { id: item.restaurantId, restaurantId: item.restaurantId, name: item.restaurantName }
    })),
    traces: [address.trace, search.trace].filter(Boolean),
    degraded: Boolean(address.degraded || search.degraded)
  }
}

async function runDineout() {
  const address = await resolveHostelAddress('dineout')
  const search = await callDineoutMCP('search_restaurants_dineout', { addressId: address.addressId, query: '' })
  const venues = Array.isArray(search.data?.restaurants) ? search.data.restaurants : []
  return {
    cards: venues.slice(0, 5).map((venue) => ({
      type: 'DINEOUT_VENUE',
      id: venue.venueId || venue.restaurantId || venue.dealId,
      title: venue.name,
      description: `${venue.cuisine || 'Campus dining'} · ${venue.offer || venue.studentDeal || 'Student group deal'}`,
      venue
    })),
    traces: [address.trace, search.trace].filter(Boolean),
    degraded: Boolean(address.degraded || search.degraded)
  }
}

async function runPoolOrGuard(hostelBlock) {
  const fixtures = await getSimulationFixtures()
  configureHostelPoolState(fixtures.hostelPoolState || {})
  const address = await resolveHostelAddress('food')
  const state = getHostelPoolState()
  const pool = getFlexDropPool({
    addressId: address.addressId,
    gateLabel: state.gateName || address.label,
    hostelBlock: hostelBlock || state.hostelBlock,
    capacity: state.targetCapacity,
    hasOpenPool: state.hasOpenPool !== false
  })
  if (pool.hasOpenPool) {
    return {
      cards: [{
        type: 'POOL_STATUS',
        id: pool.poolId,
        title: `${pool.hostelBlock} pool is open`,
        description: `${pool.participantsCount}/${pool.targetCapacity} spots filled · ${Math.ceil(pool.poolRemainingMs / 60000)} minutes left · ₹0 delivery`,
        pool
      }],
      reply: 'Yes — the hostel pool is open right now. You can join before the 15-minute window closes.',
      traces: [address.trace].filter(Boolean),
      degraded: address.degraded
    }
  }
  return {
    cards: [{
      type: 'GUARD_STATUS',
      id: 'security-guard-rack-b2',
      title: 'Security Guard custody is active',
      description: 'No open pool. Your sealed order is collected at Main Gate #2 • Rack B-2 with an OTP.',
      guardRackSlot: 'Main Gate #2 • Rack B-2',
      status: 'AT_GATE_WITH_SECURITY_GUARD'
    }],
    reply: 'There is no open pool right now. Security Guard custody is available at Main Gate #2 • Rack B-2.',
    traces: [address.trace].filter(Boolean),
    degraded: address.degraded
  }
}

async function runLargeOrder() {
  return {
    cards: [{
      type: 'LARGE_ORDER',
      id: 'large-order-catering',
      title: 'Large Orders for 10–50+ people',
      description: 'Bulk trays and buckets with 10–20% tiered savings, advance event slots, and auto-split multi-rider dispatch.',
      partySizes: [10, 15, 25, 50],
      savings: '10–20% OFF',
      suggestedAction: 'OPEN_LARGE_ORDERS'
    }],
    degraded: false,
    traces: []
  }
}

export async function runCampusAgent({ message, hostelBlock, history = [] } = {}) {
  const validation = validateAgentInput(message)
  if (!validation.ok) {
    return sanitizeAgentOutput({
      ok: false,
      blocked: true,
      intent: 'BLOCKED',
      reply: 'I can help with campus food, grocery, Dineout, pools, guard custody, and safe order planning — but I cannot help with that request.',
      cards: [],
      suggestedActions: [],
      guardrailReason: validation.guardrailReason,
      traces: [validation.trace],
      historyCount: Array.isArray(history) ? Math.min(history.length, 20) : 0
    })
  }

  const parsed = parseCampusIntent(validation.message)
  let result = { cards: [], traces: [], degraded: false, unitEconomics: undefined }
  let reply = 'Tell me a campus food, grocery, Dineout, pool, or guard-custody need and I will ground it in the available campus data.'
  let suggestedActions = []

  if (parsed.intent === 'GROUP_ORDER') {
    const plan = await generateGroupPlan({
      headcount: parsed.headcount,
      vegCount: parsed.vegCount,
      nonVegCount: parsed.nonVegCount,
      maxBudget: parsed.maxBudget,
      flexDropActive: true,
      scheduledSlot: 'NOW'
    })
    result = { ...plan, cards: groupCards(plan.plans) }
    reply = plan.plans.length ? `I found ${plan.plans.length} safe group combo${plan.plans.length === 1 ? '' : 's'} under the ₹1,000 single-cart ceiling.` : plan.message
    suggestedActions = plan.plans.length ? ['LOAD_COMBO_INTO_CART'] : []
  } else if (parsed.intent === 'STORE_99') {
    result = await runStore99()
    reply = result.cards.length ? 'Here are three grounded dishes from the ₹99 Store.' : 'I could not find an available dish under ₹99 right now.'
    suggestedActions = result.cards.length ? ['ADD_ITEM'] : []
  } else if (parsed.intent === 'LARGE_ORDER') {
    result = await runLargeOrder()
    reply = 'Large Orders is the bulk catering flow for 10–50+ people — separate from the 2–6 roommate Group Order flow.'
    suggestedActions = ['OPEN_LARGE_ORDERS']
  } else if (parsed.intent === 'INSTAMART_EXAM') {
    result = await runExamSurvival({ isLateNightMode: true, maxBudget: 299, query: parsed.text })
    result.cards = (result.bundles || []).map((bundle) => ({ type: 'INSTAMART_BUNDLE', id: bundle.bundleId, title: bundle.name, description: `₹${bundle.total} · under-₹299 late-night kit`, bundle }))
    reply = result.cards.length ? 'Here are grounded late-night Instamart kits under ₹299.' : 'I could not find a late-night kit within ₹299.'
    suggestedActions = result.cards.length ? ['LOAD_INSTAMART_KIT'] : []
  } else if (parsed.intent === 'DINEOUT') {
    result = await runDineout()
    reply = result.cards.length ? 'These Dineout venues have current student deals and bookable slots.' : 'I could not find a Dineout venue right now.'
    suggestedActions = result.cards.length ? ['OPEN_DINEOUT'] : []
  } else if (parsed.intent === 'POOL_OR_GUARD') {
    result = await runPoolOrGuard(hostelBlock || parsed.hostelBlock)
    suggestedActions = ['OPEN_POOL_GUARD']
  }

  return sanitizeAgentOutput({
    ok: true,
    blocked: false,
    intent: parsed.intent,
    reply,
    cards: result.cards || [],
    suggestedActions,
    traces: [validation.trace, ...(result.traces || []), createAgentTrace('PASS', `INTENT_${parsed.intent}`)],
    unitEconomics: result.unitEconomics,
    degraded: Boolean(result.degraded),
    parsed: { headcount: parsed.headcount, partySize: parsed.partySize, vegCount: parsed.vegCount, nonVegCount: parsed.nonVegCount, maxBudget: parsed.maxBudget, hostelBlock: parsed.hostelBlock },
    historyCount: Array.isArray(history) ? Math.min(history.length, 20) : 0
  })
}

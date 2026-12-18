import { Router } from 'express'
import { callFoodMCP, mapWithConcurrency, resolveHostelAddress } from '../lib/mcp-client.js'
import { buildGroupCombos } from '../lib/budget-solver.js'
import { normalizeScheduledSlot } from '../lib/pool-relay-engine.js'

function integer(value, fallback = 0) {
  const parsed = Number(value)
  return Number.isInteger(parsed) ? parsed : fallback
}

function restaurantList(data) {
  if (Array.isArray(data?.restaurants)) return data.restaurants
  if (Array.isArray(data?.data?.restaurants)) return data.data.restaurants
  if (Array.isArray(data)) return data
  return []
}

function menuPayload(data, restaurant) {
  if (data?.restaurant?.menu) return data.restaurant.menu
  if (data?.menu) return data.menu
  if (Array.isArray(data?.items)) return { items: data.items }
  return restaurant.menu || restaurant.items || []
}

export async function generateGroupPlan(body = {}) {
  const headcount = integer(body.headcount)
  const vegCount = integer(body.vegCount)
  const nonVegCount = integer(body.nonVegCount)
  const maxBudget = Number(body.maxBudget)
  if (headcount < 1 || vegCount < 0 || nonVegCount < 0 || vegCount + nonVegCount !== headcount || !Number.isFinite(maxBudget) || maxBudget <= 0) {
    const error = new Error('Use a positive budget and exact veg/non-veg counts matching headcount')
    error.status = 400
    throw error
  }

  const address = await resolveHostelAddress()
  const search = await callFoodMCP('search_restaurants', {
    query: body.query || '',
    addressId: address.addressId,
    availabilityStatus: 'OPEN'
  })
  const openRestaurants = restaurantList(search.data).filter((restaurant) => String(restaurant.availabilityStatus || restaurant.status || 'OPEN').toUpperCase() === 'OPEN')
  const scheduledSlot = normalizeScheduledSlot(body.scheduledSlot)
  const menuResults = await mapWithConcurrency(openRestaurants.slice(0, 5), async (restaurant) => {
    const restaurantId = restaurant.restaurantId || restaurant.id
    const menu = await callFoodMCP('get_restaurant_menu', { restaurantId, addressId: address.addressId })
    return {
      ...restaurant,
      restaurantId,
      menu: menuPayload(menu.data, restaurant),
      menuDegraded: menu.degraded,
      menuTrace: menu.trace
    }
  }, 4)
  const plans = buildGroupCombos(menuResults, {
    headcount,
    vegCount,
    nonVegCount,
    maxBudget,
    flexDropActive: body.flexDropActive === true,
    scheduledSlot
  })
  const degraded = Boolean(address.degraded || search.degraded || menuResults.some((restaurant) => restaurant.menuDegraded))
  const traces = [address.trace, search.trace, ...menuResults.map((restaurant) => restaurant.menuTrace)].filter(Boolean)
  const selectedTotal = plans[0]?.totalPayable || 0
  return {
    plans,
    degraded,
    traces,
    unitEconomics: { riderMinutesSaved: plans.length * 14, deliveryCostDelta: body.flexDropActive === true ? -35 : 0, aovLift: selectedTotal, netMarginDelta: plans.length ? 37 : 0 },
    addressId: address.addressId,
    addressLabel: address.label,
    scheduledSlot,
    constraints: { headcount, vegCount, nonVegCount, maxBudget: Math.min(1000, maxBudget), scheduledSlot },
    message: plans.length ? undefined : 'No open restaurant can satisfy all dietary and budget constraints.'
  }
}

const router = Router()

router.post('/', async (req, res, next) => {
  try {
    res.json(await generateGroupPlan(req.body))
  } catch (error) {
    next(error)
  }
})

export default router

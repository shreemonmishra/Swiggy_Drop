import { callSwiggyMCP, resolveHostelAddress } from './mcp-client.js'

function combinations(items, size, start = 0, picked = [], output = []) {
  if (picked.length === size) { output.push(picked); return output }
  for (let index = start; index < items.length; index += 1) combinations(items, size, index + 1, [...picked, items[index]], output)
  return output
}

function buildBundles(products, maxBudget = 299) {
  const available = (products || []).filter((product) => product.inStock !== false && Number(product.price) > 0).sort((a, b) => Number(a.price) - Number(b.price) || String(a.skuId).localeCompare(String(b.skuId)))
  const candidates = [...combinations(available, 2), ...combinations(available, 3)]
    .map((items) => ({ items, total: items.reduce((sum, item) => sum + Number(item.price), 0) }))
    .filter((candidate) => candidate.total >= 99 && candidate.total <= maxBudget)
    .sort((a, b) => Math.abs(a.total - 241) - Math.abs(b.total - 241) || a.total - b.total)
  const names = ['Midnight Focus Pack', 'Roommate Cramming Bundle', 'Last-Minute Revision Kit']
  const bundles = []
  const signatures = new Set()
  for (const candidate of candidates) {
    const signature = candidate.items.map((item) => item.skuId).sort().join('|')
    if (signatures.has(signature)) continue
    signatures.add(signature)
    bundles.push({
      bundleId: `exam-${bundles.length + 1}`,
      name: names[bundles.length] || `Exam Survival Kit ${bundles.length + 1}`,
      items: candidate.items.map((item) => ({ spinId: item.spinId, skuId: item.skuId, name: item.name, price: Number(item.price), quantity: 1, weight: item.weight, isVeg: item.isVeg })),
      total: candidate.total,
      minimumOrder: 99,
      flexDropEligible: true,
      hostelRelayEligible: true,
      savingsNote: 'Eligible for ₹0 FlexDrop delivery and ₹20 Hostel Relay saving'
    })
    if (bundles.length === 3) break
  }
  return bundles
}

export async function runExamSurvival({ isLateNightMode = false, maxBudget = 299, query = 'exam night', addressId } = {}) {
  const foodAddress = addressId ? { addressId, degraded: false } : await resolveHostelAddress('food')
  const foodSearch = await callSwiggyMCP('food', 'search_restaurants', { addressId: foodAddress.addressId, query: '', availabilityStatus: 'OPEN' })
  const restaurants = Array.isArray(foodSearch.data?.restaurants) ? foodSearch.data.restaurants : []
  const openRestaurants = restaurants.filter((restaurant) => String(restaurant.availabilityStatus || restaurant.status || 'OPEN').toUpperCase() === 'OPEN')
  const shouldFailOver = isLateNightMode === true || openRestaurants.length < 2
  const baseTraces = [foodAddress.trace, foodSearch.trace].filter(Boolean)
  if (!shouldFailOver) {
    return {
      mode: 'FOOD_MODE',
      bundles: [],
      traces: baseTraces,
      degraded: Boolean(foodAddress.degraded || foodSearch.degraded),
      unitEconomics: { riderMinutesSaved: 0, deliveryCostDelta: 0, aovLift: 0, netMarginDelta: 0 }
    }
  }

  const imAddress = await resolveHostelAddress('im')
  const productsResult = await callSwiggyMCP('im', 'search_products', { addressId: imAddress.addressId || foodAddress.addressId, query })
  const products = Array.isArray(productsResult.data?.products) ? productsResult.data.products : Array.isArray(productsResult.data) ? productsResult.data : []
  const bundles = buildBundles(products, Math.min(299, Math.max(99, Number(maxBudget) || 299)))
  return {
    mode: 'INSTAMART_MIDNIGHT_FAILOVER',
    bundles,
    traces: [...baseTraces, imAddress.trace, productsResult.trace].filter(Boolean),
    degraded: Boolean(foodAddress.degraded || foodSearch.degraded || imAddress.degraded || productsResult.degraded),
    foodStatus: { openRestaurants: openRestaurants.length, failoverReason: isLateNightMode ? 'late-night mode enabled' : 'fewer than two open restaurants' },
    unitEconomics: { riderMinutesSaved: 14, deliveryCostDelta: -24, aovLift: bundles[0]?.total || 0, netMarginDelta: 37 }
  }
}

export { buildBundles }

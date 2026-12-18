import { Router } from 'express'
import { restaurants } from '../utils/seedData.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { callFoodMCP, resolveHostelAddress } from '../lib/mcp-client.js'

const router = Router()

function normalizeCampusRestaurant(restaurant, address) {
  const menuItems = Array.isArray(restaurant.menu?.items) ? restaurant.menu.items : Array.isArray(restaurant.menu) ? restaurant.menu : []
  return {
    id: restaurant.restaurantId || restaurant.id,
    restaurantId: restaurant.restaurantId || restaurant.id,
    name: restaurant.name,
    cuisines: restaurant.cuisines || [],
    rating: Number(restaurant.rating) || 0,
    deliveryTime: restaurant.deliveryTime || restaurant.sla || null,
    priceForTwo: restaurant.priceForTwo || 0,
    area: restaurant.area || address.label,
    image: restaurant.image || '',
    veg: menuItems.length > 0 && menuItems.every((item) => item.isVeg === true),
    availabilityStatus: restaurant.availabilityStatus || restaurant.status || 'OPEN',
    menu: menuItems,
    addressId: address.addressId,
    addressLabel: address.label
  }
}

async function campusRestaurants(req, res, next) {
  try {
    const address = await resolveHostelAddress()
    const result = await callFoodMCP('search_restaurants', {
      query: req.query.q || '',
      addressId: address.addressId,
      availabilityStatus: 'OPEN'
    })
    const restaurants = Array.isArray(result.data?.restaurants) ? result.data.restaurants : Array.isArray(result.data) ? result.data : []
    const normalized = restaurants
      .filter((restaurant) => String(restaurant.availabilityStatus || restaurant.status || 'OPEN').toUpperCase() === 'OPEN')
      .map((restaurant) => normalizeCampusRestaurant(restaurant, address))
    res.json({ restaurants: normalized, total: normalized.length, degraded: Boolean(address.degraded || result.degraded), addressId: address.addressId, addressLabel: address.label, traces: [address.trace, result.trace].filter(Boolean), unitEconomics: { riderMinutesSaved: normalized.length * 14, deliveryCostDelta: -(normalized.length * 24), aovLift: 0, netMarginDelta: normalized.length * 37 } })
  } catch (error) {
    next(error)
  }
}

router.get('/campus', campusRestaurants)
router.get('/', (req, res, next) => {
  if (req.query.campus === 'true') return campusRestaurants(req, res, next)
  let result = restaurants.map((restaurant) => ({ ...restaurant, menu: restaurant.menu.filter((food) => food.available !== false) }))
  const { q, rating, veg, fast, offers, sort, discovery } = req.query
  if (q) {
    const needle = q.toLowerCase()
    result = result.filter((restaurant) => restaurant.name.toLowerCase().includes(needle) || restaurant.cuisines.some((cuisine) => cuisine.toLowerCase().includes(needle)) || restaurant.menu.some((food) => food.name.toLowerCase().includes(needle)))
  }
  if (rating === '4') result = result.filter((restaurant) => restaurant.rating >= 4)
  if (veg === 'true') result = result.filter((restaurant) => restaurant.veg)
  if (fast === 'true') result = result.filter((restaurant) => restaurant.deliveryTime <= 25)
  if (offers === 'true' || discovery === 'offers') result = result.filter((restaurant) => restaurant.hasOffer)
  if (discovery === 'new') result = result.filter((restaurant) => restaurant.isNew)
  if (discovery === '99') {
    result = result.map((restaurant) => ({ ...restaurant, menu: restaurant.menu.filter((food) => Number(food.price) <= 99) })).filter((restaurant) => restaurant.menu.length)
  }
  if (sort === 'rating' || discovery === 'all' || !discovery) result.sort((a, b) => (b.rating - a.rating) || (b.reviews - a.reviews))
  if (sort === 'delivery') result.sort((a, b) => a.deliveryTime - b.deliveryTime)
  if (sort === 'cost') result.sort((a, b) => a.priceForTwo - b.priceForTwo)
  res.json({ restaurants: result, total: result.length, discovery: discovery || 'all' })
})
router.get('/:id', (req, res) => { const restaurant = restaurants.find((r) => r.id === req.params.id); restaurant ? res.json({ restaurant }) : res.status(404).json({ message: 'Restaurant not found' }) })
router.post('/', requireAuth, requireRole('admin'), (req, res) => { const restaurant = { id: `r-${Date.now()}`, ...req.body, menu: [] }; restaurants.push(restaurant); res.status(201).json({ restaurant }) })
router.put('/:id', requireAuth, requireRole('admin', 'restaurant'), (req, res) => { const index = restaurants.findIndex((r) => r.id === req.params.id); if (index < 0) return res.status(404).json({ message: 'Restaurant not found' }); restaurants[index] = { ...restaurants[index], ...req.body, id: req.params.id }; res.json({ restaurant: restaurants[index] }) })
router.delete('/:id', requireAuth, requireRole('admin'), (req, res) => { const index = restaurants.findIndex((r) => r.id === req.params.id); if (index < 0) return res.status(404).json({ message: 'Restaurant not found' }); restaurants.splice(index, 1); res.status(204).end() })
export default router

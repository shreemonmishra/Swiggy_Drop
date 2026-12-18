import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const fixtures = require('../../data/simulation-fixtures.json')
const foodImage = 'https://images.unsplash.com/photo-1563379091339-03246963d51a?auto=format&fit=crop&w=900&q=85'

const fixtureMenu = (restaurant) => (restaurant.menu?.items || []).map((item) => ({
  id: item.menu_item_id,
  menu_item_id: item.menu_item_id,
  name: item.name,
  category: item.category,
  price: item.price,
  rating: item.rating || 4.5,
  veg: item.isVeg === true,
  isVeg: item.isVeg === true,
  description: item.description || 'Made fresh with generous portions and bright, balanced flavour.',
  image: restaurant.image || foodImage,
  bestseller: Boolean(item.bestseller),
  available: item.inStock !== false
}))

export const restaurants = fixtures.restaurants.map((restaurant) => ({
  id: restaurant.restaurantId,
  restaurantId: restaurant.restaurantId,
  name: restaurant.name,
  cuisines: restaurant.cuisines || [],
  rating: restaurant.rating,
  reviews: restaurant.reviews || 0,
  deliveryTime: restaurant.deliveryTime,
  priceForTwo: restaurant.priceForTwo || 0,
  area: restaurant.area || 'Campus',
  offer: restaurant.offer || restaurant.offerTag || '',
  offerTag: restaurant.offerTag || '',
  hasOffer: restaurant.hasOffer ?? Boolean(restaurant.offer || restaurant.offerTag),
  isNew: Boolean(restaurant.isNew),
  launchedLabel: restaurant.launchedLabel || (restaurant.isNew ? 'NEW' : ''),
  introOffer: restaurant.introOffer || '',
  image: restaurant.image || foodImage,
  veg: fixtureMenu(restaurant).length > 0 && fixtureMenu(restaurant).every((item) => item.veg),
  promoted: restaurant.rating >= 4.5,
  tags: restaurant.offerTag ? [restaurant.offerTag] : [],
  description: restaurant.description || `${restaurant.cuisines?.join(', ') || 'Campus'} favourites made for student budgets.`,
  availabilityStatus: restaurant.availabilityStatus || 'OPEN',
  menu: fixtureMenu(restaurant)
}))
export const coupons = [
  { code: 'CRUMB100', type: 'fixed', value: 100, minOrder: 499, maxDiscount: 100, expiresAt: '2026-12-31' },
  { code: 'FIRSTBITE', type: 'percentage', value: 20, minOrder: 299, maxDiscount: 150, expiresAt: '2026-12-31' },
  { code: 'WEEKEND', type: 'fixed', value: 75, minOrder: 399, maxDiscount: 75, expiresAt: '2026-12-31' }
]
export const users = []
export const orders = []
export const carts = new Map()

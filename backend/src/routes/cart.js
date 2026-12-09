import { Router } from 'express'
import { carts, restaurants } from '../utils/seedData.js'
import { optionalAuth } from '../middleware/auth.js'

const router = Router()
const ownerKey = (req) => req.user?.id || req.headers['x-guest-id'] || 'guest'
router.get('/', optionalAuth, (req, res) => res.json({ cart: carts.get(ownerKey(req)) || { items: [], restaurantId: null } }))
router.post('/', optionalAuth, (req, res) => { const key = ownerKey(req); const { food, restaurantId } = req.body; const restaurant = restaurants.find((r) => r.id === restaurantId); if (!food || !restaurant) return res.status(400).json({ message: 'A food item and restaurant are required' }); let cart = carts.get(key) || { items: [], restaurantId }; if (cart.restaurantId !== restaurantId) cart = { items: [], restaurantId }; const current = cart.items.find((item) => item.foodId === food.id); if (current) current.quantity += 1; else cart.items.push({ foodId: food.id, name: food.name, price: food.price, quantity: 1 }); carts.set(key, cart); res.status(201).json({ cart }) })
router.put('/:foodId', optionalAuth, (req, res) => { const cart = carts.get(ownerKey(req)); if (!cart) return res.status(404).json({ message: 'Cart not found' }); const item = cart.items.find((i) => i.foodId === req.params.foodId); if (!item) return res.status(404).json({ message: 'Item not found' }); item.quantity = Number(req.body.quantity); cart.items = cart.items.filter((i) => i.quantity > 0); carts.set(ownerKey(req), cart); res.json({ cart }) })
router.delete('/', optionalAuth, (req, res) => { carts.delete(ownerKey(req)); res.status(204).end() })
export default router

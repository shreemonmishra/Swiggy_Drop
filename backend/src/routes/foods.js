import { Router } from 'express'
import { restaurants } from '../utils/seedData.js'
import { requireAuth, requireRole } from '../middleware/auth.js'

const router = Router()
const allFoods = () => restaurants.flatMap((restaurant) => restaurant.menu.map((food) => ({ ...food, restaurantId: restaurant.id, restaurantName: restaurant.name })))
router.get('/', (req, res) => { let foods = allFoods(); if (req.query.q) foods = foods.filter((f) => f.name.toLowerCase().includes(req.query.q.toLowerCase()) || f.category.toLowerCase().includes(req.query.q.toLowerCase())); res.json({ foods }) })
router.get('/:id', (req, res) => { const food = allFoods().find((f) => f.id === req.params.id); food ? res.json({ food }) : res.status(404).json({ message: 'Food not found' }) })
router.post('/', requireAuth, requireRole('admin', 'restaurant'), (req, res) => { const restaurant = restaurants.find((r) => r.id === req.body.restaurantId); if (!restaurant) return res.status(404).json({ message: 'Restaurant not found' }); const food = { id: `food-${Date.now()}`, ...req.body, available: true }; restaurant.menu.push(food); res.status(201).json({ food }) })
router.put('/:id', requireAuth, requireRole('admin', 'restaurant'), (req, res) => { for (const restaurant of restaurants) { const index = restaurant.menu.findIndex((f) => f.id === req.params.id); if (index >= 0) { restaurant.menu[index] = { ...restaurant.menu[index], ...req.body, id: req.params.id }; return res.json({ food: restaurant.menu[index] }) } } return res.status(404).json({ message: 'Food not found' }) })
router.delete('/:id', requireAuth, requireRole('admin', 'restaurant'), (req, res) => { for (const restaurant of restaurants) { const index = restaurant.menu.findIndex((f) => f.id === req.params.id); if (index >= 0) { restaurant.menu.splice(index, 1); return res.status(204).end() } } return res.status(404).json({ message: 'Food not found' }) })
export default router

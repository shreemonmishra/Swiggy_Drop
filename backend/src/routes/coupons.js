import { Router } from 'express'
import { coupons } from '../utils/seedData.js'
import { safeTotal } from '../utils/validation.js'

const router = Router()
router.get('/', (_req, res) => res.json({ coupons }))
router.post('/validate', (req, res) => { const code = String(req.body.code || '').toUpperCase(); const coupon = coupons.find((item) => item.code === code); const subtotal = safeTotal(req.body.items || []) || Number(req.body.subtotal || 0); if (!coupon) return res.status(404).json({ message: 'That coupon code is not valid' }); if (new Date(coupon.expiresAt) < new Date()) return res.status(400).json({ message: 'This coupon has expired' }); if (subtotal < coupon.minOrder) return res.status(400).json({ message: `Add ₹${coupon.minOrder - subtotal} more to use this coupon` }); const discount = coupon.type === 'percentage' ? Math.min(Math.round(subtotal * coupon.value / 100), coupon.maxDiscount) : Math.min(coupon.value, coupon.maxDiscount); res.json({ coupon, discount }) })
export default router

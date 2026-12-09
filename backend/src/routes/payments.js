import { Router } from 'express'
import crypto from 'node:crypto'
import Razorpay from 'razorpay'
import { requireAuth } from '../middleware/auth.js'

const router = Router()
router.post('/create-order', requireAuth, async (req, res) => { if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) return res.status(503).json({ message: 'Razorpay is not configured. Use cash on delivery for local testing.', providerConfigured: false }); const razorpay = new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET }); try { const order = await razorpay.orders.create({ amount: Math.round(Number(req.body.amount) * 100), currency: 'INR', receipt: `crumbly_${Date.now()}`, notes: { userId: req.user.id } }); res.json({ order, keyId: process.env.RAZORPAY_KEY_ID, providerConfigured: true }) } catch (error) { res.status(502).json({ message: 'Unable to create payment order', detail: error.message }) } })
router.post('/verify', requireAuth, (req, res) => { const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body; if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) return res.status(400).json({ message: 'Payment verification fields are required' }); if (!process.env.RAZORPAY_KEY_SECRET) return res.status(503).json({ message: 'Razorpay is not configured' }); const expected = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET).update(`${razorpay_order_id}|${razorpay_payment_id}`).digest('hex'); if (expected !== razorpay_signature) return res.status(400).json({ message: 'Payment signature could not be verified' }); res.json({ verified: true, paymentId: razorpay_payment_id }) })
export default router

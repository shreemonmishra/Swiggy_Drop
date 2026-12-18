import express from 'express'
import cors from 'cors'
import authRoutes from './routes/auth.js'
import restaurantRoutes from './routes/restaurants.js'
import foodRoutes from './routes/foods.js'
import cartRoutes from './routes/cart.js'
import orderRoutes from './routes/orders.js'
import couponRoutes from './routes/coupons.js'
import paymentRoutes from './routes/payments.js'
import adminRoutes from './routes/admin.js'
import groupPlanRoutes from './routes/groupPlan.js'
import flexDropRoutes from './routes/flexdrop.js'
import confirmRoutes from './routes/confirm.js'
import relayRoutes from './routes/relay.js'
import examSurvivalRoutes from './routes/examSurvival.js'
import aiComboRoutes from './routes/aiCombo.js'
import poolRoutes from './routes/pool.js'
import dineoutRoutes from './routes/dineout.js'
import instamartRoutes from './routes/instamart.js'
import agentRoutes from './routes/agent.js'

const app = express()

app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }))
app.use(express.json({ limit: '1mb' }))
app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'crumbly-api', time: new Date().toISOString() }))
app.use('/api/auth', authRoutes)
app.use('/api/restaurants', restaurantRoutes)
app.use('/api/foods', foodRoutes)
app.use('/api/cart', cartRoutes)
app.use('/api/orders', orderRoutes)
app.use('/api/coupons', couponRoutes)
app.use('/api/payments', paymentRoutes)
app.use('/api/admin', adminRoutes)
app.use('/api/group-plan', groupPlanRoutes)
app.use('/api/flexdrop', flexDropRoutes)
app.use('/api/confirm', confirmRoutes)
app.use('/api/relay', relayRoutes)
app.use('/api/exam-survival', examSurvivalRoutes)
app.use('/api/ai-combo', aiComboRoutes)
app.use('/api/pool', poolRoutes)
app.use('/api/pools', poolRoutes)
app.use('/api/dineout', dineoutRoutes)
app.use('/api/instamart', instamartRoutes)
app.use('/api/agent', agentRoutes)
app.use((error, _req, res, _next) => {
  console.error(error)
  res.status(error.status || 500).json({ message: error.message || 'Something went wrong on the server' })
})

export default app

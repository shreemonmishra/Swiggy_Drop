import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import http from 'node:http'
import { Server } from 'socket.io'
import { connectDatabase } from './config/db.js'
import authRoutes from './routes/auth.js'
import restaurantRoutes from './routes/restaurants.js'
import foodRoutes from './routes/foods.js'
import cartRoutes from './routes/cart.js'
import orderRoutes, { setOrderIo } from './routes/orders.js'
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

const app = express()
const server = http.createServer(app)
const port = process.env.PORT || 4000
const io = new Server(server, { cors: { origin: process.env.CLIENT_URL || 'http://localhost:5173', methods: ['GET', 'POST', 'PUT'] } })
await connectDatabase()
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
app.use('/api/pools', poolRoutes)
app.use((error, _req, res, _next) => { console.error(error); res.status(500).json({ message: 'Something went wrong on the server' }) })
io.on('connection', (socket) => { socket.on('order:watch', (orderId) => socket.join(`order:${orderId}`)); socket.on('disconnect', () => {}) })
setOrderIo(io)
server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`Port ${port} is already in use. Stop the existing Crumbly API process or set a different PORT in backend/.env.`)
    process.exit(1)
  }
  console.error('Unable to start the Crumbly API:', error)
  process.exit(1)
})
server.listen(port, () => console.log(`Crumbly API listening on http://localhost:${port}`))

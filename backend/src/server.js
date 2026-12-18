import 'dotenv/config'
import http from 'node:http'
import { Server } from 'socket.io'
import { connectDatabase } from './config/db.js'
import app from './app.js'
import { setOrderIo } from './routes/orders.js'
import { orders } from './utils/seedData.js'
import { verifyUserToken } from './middleware/auth.js'

const server = http.createServer(app)
const port = process.env.PORT || 4000
const io = new Server(server, { cors: { origin: process.env.CLIENT_URL || 'http://localhost:5173', methods: ['GET', 'POST', 'PUT'] } })

await connectDatabase()
io.use((socket, next) => {
  const token = socket.handshake.auth?.token
  const user = verifyUserToken(token)
  if (!user) return next(new Error('Authentication required'))
  socket.user = user
  next()
})
io.on('connection', (socket) => {
  socket.on('order:watch', (orderId) => {
    const order = orders.find((candidate) => candidate.id === String(orderId))
    const canWatch = order && (order.userId === socket.user.id || ['admin', 'restaurant'].includes(socket.user.role))
    if (!canWatch) return socket.emit('order:watch:error', { message: 'Order not found' })
    socket.join(`order:${order.id}`)
  })
  socket.on('disconnect', () => {})
})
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

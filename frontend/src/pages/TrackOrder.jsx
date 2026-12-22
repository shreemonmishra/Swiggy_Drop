import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Briefcase, Check, Clock3, DoorOpen, LockKeyhole, MapPin, Phone, Radio, ShoppingBag, UserRound } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { io } from 'socket.io-client'
import { useStore } from '../context/StoreContext'
import { api } from '../services/api'
import { DEMO_HINTS_ENABLED } from '../config/demoMode'

const stages = ['Order placed', 'Restaurant accepted', 'Food preparation', 'Picked up', 'On the way', 'Delivered']
const RAPID_IST_TICK_MS = 3000
const INITIAL_ETA_MINS = 5

function getIstNowMs() {
  const now = new Date()
  const istParts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  }).formatToParts(now)
  const map = Object.fromEntries(istParts.map((p) => [p.type, p.value]))
  return Date.parse(`${map.year}-${map.month}-${map.day}T${map.hour}:${map.minute}:${map.second}+05:30`)
}

function isDeliveredStatus(status) {
  return status === 'Delivered' || status === 'DELIVERED' || status === 'COLLECTED_FROM_GUARD' || status === 'COLLECTED'
}

export default function TrackOrder() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { orders, restaurants, notify } = useStore()
  const initial = orders.find((o) => o.id === id) || orders[0]
  const [liveOrder, setLiveOrder] = useState(initial)
  const [handoverOtp, setHandoverOtp] = useState('')
  const [istCountdownMins, setIstCountdownMins] = useState(() =>
    isDeliveredStatus(initial?.status) ? 0 : INITIAL_ETA_MINS
  )
  const istStartMsRef = useRef(getIstNowMs())
  const redirectedRef = useRef(false)

  useEffect(() => {
    if (!initial?.id) return undefined
    setLiveOrder(initial)
    istStartMsRef.current = getIstNowMs()
    setIstCountdownMins(isDeliveredStatus(initial.status) ? 0 : INITIAL_ETA_MINS)

    let token = null
    try {
      token = window.localStorage.getItem('crumbly_token')
    } catch {
      token = null
    }
    const socket = io('/', {
      path: '/socket.io',
      auth: token ? { token } : undefined
    })
    socket.emit('order:watch', initial.id)
    socket.on('order:update', (next) => {
      setLiveOrder(next)
      if (isDeliveredStatus(next?.status)) {
        setIstCountdownMins(0)
      } else if (typeof next?.eta === 'number') {
        setIstCountdownMins(Math.max(1, Math.min(INITIAL_ETA_MINS, next.eta)))
      }
    })
    return () => {
      socket.off('order:update')
      socket.disconnect()
    }
  }, [initial?.id])

  useEffect(() => {
    if (!liveOrder?.id) return undefined
    if (liveOrder.status === 'Cancelled' || isDeliveredStatus(liveOrder.status)) return undefined

    const timer = setInterval(() => {
      const elapsedIstMs = Math.max(0, getIstNowMs() - istStartMsRef.current)
      const stepsElapsed = Math.floor(elapsedIstMs / RAPID_IST_TICK_MS)
      const nextMins = INITIAL_ETA_MINS - stepsElapsed

      if (nextMins <= 0) {
        setIstCountdownMins(0)
        setLiveOrder((prev) => (prev ? { ...prev, status: 'Delivered', eta: 0 } : prev))
        clearInterval(timer)
        return
      }

      setIstCountdownMins(nextMins)
      const stageIdx = Math.min(stages.length - 2, stepsElapsed)
      setLiveOrder((prev) =>
        prev && !isDeliveredStatus(prev.status) && prev.status !== 'Cancelled'
          ? { ...prev, eta: nextMins, status: stages[stageIdx] || prev.status }
          : prev
      )
    }, RAPID_IST_TICK_MS)

    return () => clearInterval(timer)
  }, [liveOrder?.id, liveOrder?.status])

  useEffect(() => {
    if (!liveOrder?.id || !isDeliveredStatus(liveOrder.status)) return
    const redirectKey = `crumbly_pool_redirect_${liveOrder.id}`
    if (redirectedRef.current || sessionStorage.getItem(redirectKey)) return
    redirectedRef.current = true
    sessionStorage.setItem(redirectKey, '1')
    const navTimer = setTimeout(() => {
      navigate(`/orders/${liveOrder.id}/pool-handoff`, {
        state: { order: liveOrder, fromTracking: true }
      })
    }, 800)
    return () => clearTimeout(navTimer)
  }, [liveOrder, navigate])

  const order = liveOrder
  if (!order) {
    return (
      <div className="page-container empty-state">
        <span>🧭</span>
        <h3>We couldn&apos;t find that order</h3>
        <Link className="button button-dark" to="/orders">View orders</Link>
      </div>
    )
  }

  const restaurant = restaurants.find((r) => r.id === order.restaurantId)
  const delivered = isDeliveredStatus(order.status)
  const currentIndex = delivered ? stages.length - 1 : Math.max(0, stages.indexOf(order.status || 'Order placed'))
  const displayEta = delivered ? 0 : Math.max(1, Math.min(INITIAL_ETA_MINS, istCountdownMins ?? order.eta ?? INITIAL_ETA_MINS))
  const etaUnit = displayEta === 1 ? 'min' : 'mins'
  const isPooled = order.deliveryMode !== 'SECURITY_GUARD' && order.flexDropPool?.isPooled !== false

  const handleRiderHandover = async (event) => {
    event.preventDefault()
    const otp = handoverOtp.trim()
    if (otp !== '4829') {
      notify('Invalid Rider Handover OTP. Use 4829.', 'error')
      return
    }
    try {
      await api.riderHandover(order.id, { otp })
    } catch {
      // local fallback for the offline demo shell
    }
    const updated = { ...order, status: 'Delivered', eta: 0, riderHandoverVerified: true }
    setLiveOrder(updated)
    setIstCountdownMins(0)
    notify('Rider handover confirmed! Redirecting to Pool Mate verification...')
  }

  return (
    <div className="page-container track-page">
      <Link className="back-link" to="/orders"><ArrowLeft size={16} /> All orders</Link>
      <div className="track-heading">
        <div>
          <p className="eyebrow">Order {order.id}</p>
          <h1>We’re on our way</h1>
          <p className="muted">
            Placed {new Date(order.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })} IST
          </p>
        </div>
        <span className="live-pill"><Radio size={14} /> Live updates</span>
      </div>
      <div className="pool-switch-strip" style={{ marginBottom: '16px' }}>
        <span>Pool Hub Quick Switch:</span>
        <div>
          <Link to="/pool-hub?role=picker" className="small-button"><DoorOpen size={13} /> At the Door (Picker)</Link>
          <Link to="/pool-hub?role=workspace" className="small-button outline"><Briefcase size={13} /> Workspace Delivery</Link>
        </div>
      </div>
      <div className="track-layout">
        <div className="tracking-card">
          <div className="map-placeholder">
            <div className="map-grid" />
            <div className="route-line" />
            <span className="map-pin restaurant-pin">🍽️</span>
            <span className="map-pin home-pin"><MapPin size={28} fill="currentColor" /></span>
            <div className="rider-bubble"><ShoppingBag size={16} /> Your rider is heading your way</div>
          </div>
          <div className="eta-card">
            <div className="eta-icon"><Clock3 size={22} /></div>
            <div>
              <strong>{delivered ? 'Delivered — enjoy your meal!' : `Arriving in ${displayEta} ${etaUnit}`}</strong>
              <p>{restaurant?.name || 'Your restaurant'} {delivered ? 'has completed this order' : 'is preparing your order'}</p>
            </div>
          </div>
          {isPooled && !delivered && order.status !== 'Cancelled' && (
            <form className="pool-rider-handover-bar" onSubmit={handleRiderHandover}>
              <span><LockKeyhole size={14} /> Primary Picker · Rider Handover OTP{DEMO_HINTS_ENABLED ? ' (Local demo OTP: 4829)' : ''}</span>
              <div>
                <input
                  value={handoverOtp}
                  onChange={(e) => setHandoverOtp(e.target.value)}
                  placeholder={DEMO_HINTS_ENABLED ? 'Local demo OTP 4829' : 'Enter 4-digit OTP'}
                  maxLength={4}
                />
                <button type="submit" className="small-button">Confirm Handover</button>
              </div>
            </form>
          )}
          <div className="timeline">
            {stages.map((stage, index) => (
              <div className={`timeline-item ${index <= currentIndex ? 'done' : ''} ${index === currentIndex ? 'current' : ''}`} key={stage}>
                <span className="timeline-dot">{index < currentIndex ? <Check size={12} /> : index + 1}</span>
                <div>
                  <strong>{stage}</strong>
                  {index === currentIndex && <p>We’ll keep you posted as things move along.</p>}
                </div>
              </div>
            ))}
          </div>
        </div>
        <aside className="track-sidebar">
          <div className="rider-card">
            <div className="rider-avatar"><UserRound size={22} /></div>
            <div>
              <p className="eyebrow">Delivery partner</p>
              <h3>Arjun is delivering</h3>
              <p className="muted">Your rider is on the way</p>
            </div>
            <button className="icon-button" onClick={() => window.open('tel:+919999999999')}><Phone size={17} /></button>
          </div>
          <div className="address-card">
            <p className="eyebrow">Delivering to</p>
            <div><MapPin size={17} /><p>{order.address}</p></div>
          </div>
          <div className="order-mini">
            <h3>Your order</h3>
            {order.items?.map((item) => (
              <div key={item.id}>
                <span>{item.quantity} × {item.name}</span>
                <strong>₹{item.price * item.quantity}</strong>
              </div>
            ))}
            <div className="order-mini-total"><span>Total</span><strong>₹{order.total}</strong></div>
          </div>
        </aside>
      </div>
    </div>
  )
}

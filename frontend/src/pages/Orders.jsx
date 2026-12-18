import { ArrowRight, CheckCircle2, Clock3, Coins, PackageCheck, RefreshCcw, ShieldCheck, Users } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../context/StoreContext'
import { api } from '../services/api'
import OtpPinInput from '../components/ui/OtpPinInput'

function formatCountdown(milliseconds) {
  const seconds = Math.max(0, Math.ceil(Number(milliseconds || 0) / 1000))
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}

export default function Orders() {
  const { user, orders, restaurants, addToCart, notify, verifySecurityCollection, verifyNeighborPoolOrder, swiggyCashBalance } = useStore()
  const [now, setNow] = useState(Date.now())
  const [collectionPin, setCollectionPin] = useState({})
  const [neighborPin, setNeighborPin] = useState({})
  const [relay, setRelay] = useState(null)

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  useEffect(() => {
    if (user) api.getRelay().then(setRelay).catch(() => {})
  }, [user, orders.length])

  if (!user) return <div className="page-container orders-page"><div className="empty-state"><span>🧾</span><h3>Sign in to view your orders</h3><p>Sign in to track active deliveries and reorder past favourites.</p><Link className="button button-dark" to="/auth">Sign in</Link></div></div>
  if (orders.length === 0) return <div className="page-container orders-page"><div className="page-title"><p className="eyebrow">Your food diary</p><h1>Orders</h1></div><div className="empty-state"><span>🧾</span><h3>No orders yet</h3><p>Your next comfort meal is only a few taps away.</p><Link className="button button-dark" to="/restaurants">Explore restaurants</Link></div></div>

  const verifyCollection = async (orderId) => {
    try {
      await verifySecurityCollection(orderId, collectionPin[orderId])
      setCollectionPin((current) => ({ ...current, [orderId]: '' }))
    } catch (error) { notify(error.message, 'error') }
  }
  const verifyNeighbor = async (relayOrderId) => {
    try {
      await verifyNeighborPoolOrder(relayOrderId, neighborPin[relayOrderId])
      const next = await api.getRelay()
      setRelay(next)
      setNeighborPin((current) => ({ ...current, [relayOrderId]: '' }))
    } catch (error) { notify(error.message, 'error') }
  }

  return <div className="page-container orders-page">
    <div className="page-title"><p className="eyebrow">Your food diary</p><h1>Orders</h1><p className="muted">Live hostel pools, runner rewards, and security custody in one place.</p></div>
    {relay?.opportunities?.length > 0 && <section className="neighbor-reward-card orders-neighbor-card"><div className="neighbor-reward-heading"><div><strong>Deliver Neighbor Pool Orders</strong><small>Verify the recipient's 4-digit OTP to earn +₹25 Swiggy Cash</small></div><span><Coins size={14} /> ₹{swiggyCashBalance}</span></div>{relay.opportunities.map((opportunity) => <div className="neighbor-reward-row" key={opportunity.relayOrderId}><div><strong>{opportunity.restaurantName || 'Pool order'}</strong><small>{opportunity.roomNumber} · {opportunity.bagCount || 1} sealed bag</small></div><OtpPinInput value={neighborPin[opportunity.relayOrderId] || ''} onChange={(value) => setNeighborPin((current) => ({ ...current, [opportunity.relayOrderId]: value }))} label="Neighbor delivery OTP" /><button className="small-button" disabled={(neighborPin[opportunity.relayOrderId] || '').length !== 4} onClick={() => verifyNeighbor(opportunity.relayOrderId)}>Verify · +₹25</button></div>)}</section>}
    <div className="orders-list">{orders.map((order) => {
      const restaurant = restaurants.find((r) => r.id === order.restaurantId || r.restaurantId === order.restaurantId)
      const custody = order.securityCustody
      const pool = order.flexDropPool
      const remaining = pool?.isPooled ? Math.max(0, Number(pool.poolClosesAt) - now) : 0
      const editable = Boolean(pool?.isPooled && order.status === 'POOL_OPEN_EDITABLE' && remaining > 0)
      const custodyId = custody?.orderId || order.id
      return <article className="order-card" key={order.id}>
        <div className="order-card-top"><div className="order-restaurant-icon">{(restaurant?.name || order.restaurantName || 'C')[0]}</div><div><h3>{restaurant?.name || order.restaurantName || order.items?.[0]?.restaurantName || 'Campus kitchen'}</h3><p className="muted">{new Date(order.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })} · {order.orderReference || order.id}</p></div><span className="order-status"><PackageCheck size={15} /> {order.status === 'AT_GATE_WITH_SECURITY_GUARD' ? 'Guard custody' : order.status || 'Order placed'}</span></div>
        {editable && <div className="pool-countdown"><div><strong><Clock3 size={14} /> Hostel Pool open</strong><span>{formatCountdown(remaining)} left · add more items for ₹0 pooled delivery</span></div><strong className="pool-timer tabular-nums">{formatCountdown(remaining)}</strong></div>}
        {pool?.isPooled && <div className="pool-progress"><div className="pool-progress-heading"><span><Users size={14} /> {pool.participantsCount || 0}/{pool.targetCapacity || 3} participants</span><strong>₹0 delivery · Save ₹35</strong></div><div className="pool-progress-track"><span style={{ width: `${Math.min(100, (Number(pool.participantsCount || 0) / Number(pool.targetCapacity || 3)) * 100)}%` }} /></div></div>}
        {custody && <div className="relay-custody my-order-custody"><ShieldCheck size={18} /><div><strong>AT_GATE_WITH_SECURITY_GUARD</strong><small>{custody.gateName} · {custody.rackSlot}</small>{order.status === 'COLLECTED_FROM_GUARD' || custody.collectionVerified ? <p className="green-text"><CheckCircle2 size={14} /> Collected successfully</p> : <><p>Collection OTP: <b>{custody.collectionOtp}</b>. Show it only to the security guard.</p><div className="relay-input-row relay-otp-row"><OtpPinInput value={collectionPin[custodyId] || ''} onChange={(value) => setCollectionPin((current) => ({ ...current, [custodyId]: value }))} label="Collection OTP" /><button className="button button-outline" disabled={(collectionPin[custodyId] || '').length !== 4} onClick={() => verifyCollection(custodyId)}>Verify collection</button></div></>}</div></div>}
        <div className="order-items">{order.items?.slice(0, 3).map((item) => <span key={item.id || item.menu_item_id}>{item.quantity} × {item.name}</span>)}{order.items?.length > 3 && <span>+{order.items.length - 3} more</span>}</div>
        <div className="order-card-bottom"><strong>Total ₹{order.total ?? order.billing?.totalPayable ?? 0}</strong><span><Clock3 size={14} /> {order.status === 'DELIVERED' || order.status === 'COLLECTED_FROM_GUARD' ? 'Complete' : `${order.eta ?? 5} mins estimated`}</span><div><Link className="small-button" to={`/orders/${order.id}`}>Track order <ArrowRight size={14} /></Link><button className="small-button outline" onClick={() => { const first = order.items?.[0]; if (first && restaurant) { addToCart(first, restaurant); notify('Added a favourite from your order') } }}><RefreshCcw size={14} /> Reorder</button></div></div>
      </article>
    })}</div>
  </div>
}

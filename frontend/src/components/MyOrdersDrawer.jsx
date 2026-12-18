import { CheckCircle2, Clock3, Coins, PackageCheck, Plus, ShieldCheck, Users, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../context/StoreContext'
import ResponsiveSheet from './ui/ResponsiveSheet'
import GatePoolStatus from './GatePoolStatus'
import OtpPinInput from './ui/OtpPinInput'
import { api } from '../services/api'

function formatCountdown(milliseconds) {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000))
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}

function orderTotal(order) { return Number(order.billing?.totalPayable ?? order.total ?? 0) }

export default function MyOrdersDrawer() {
  const { user, orders, ordersOpen, closeOrdersDrawer, restaurants, addItemsToOrder, verifySecurityCollection, verifyNeighborPoolOrder, swiggyCashBalance } = useStore()
  const [now, setNow] = useState(Date.now())
  const [pickerOrderId, setPickerOrderId] = useState(null)
  const [collectionPin, setCollectionPin] = useState({})
  const [neighborPin, setNeighborPin] = useState({})
  const [neighborBusy, setNeighborBusy] = useState({})
  const [relayTelemetry, setRelayTelemetry] = useState(null)
  useEffect(() => {
    if (!ordersOpen) return undefined
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [ordersOpen])
  const hasPoolOrder = useMemo(() => Boolean(user) && orders.some((order) => order.flexDropPool?.isPooled), [user, orders])
  useEffect(() => {
    if (!user || !ordersOpen || !hasPoolOrder) return undefined
    let cancelled = false
    api.getRelay().then((data) => { if (!cancelled) setRelayTelemetry(data) }).catch(() => {})
    return () => { cancelled = true }
  }, [user, ordersOpen, hasPoolOrder])

  const activeOrders = user ? orders.filter((order) => {
    if (!order.flexDropPool?.isPooled) return false
    return order.status === 'POOL_OPEN_EDITABLE' && Number(order.flexDropPool.poolClosesAt) > now
  }) : []
  const neighborOpportunities = relayTelemetry?.opportunities || []
  const verifyNeighbor = async (relayOrderId) => {
    setNeighborBusy((current) => ({ ...current, [relayOrderId]: true }))
    try {
      await verifyNeighborPoolOrder(relayOrderId, neighborPin[relayOrderId])
      const next = await api.getRelay()
      setRelayTelemetry(next)
      setNeighborPin((current) => ({ ...current, [relayOrderId]: '' }))
    } catch {}
    setNeighborBusy((current) => ({ ...current, [relayOrderId]: false }))
  }
  return <ResponsiveSheet isOpen={ordersOpen} onClose={closeOrdersDrawer} eyebrow="Campus delivery" title="My Orders" wide>
    <div className="my-orders-drawer">
      <div className="my-orders-intro"><div><strong>Track every hostel drop</strong><span>{activeOrders.length ? `${activeOrders.length} pool order${activeOrders.length > 1 ? 's' : ''} still open` : 'Your recent orders and gate custody history'}</span></div><span className="my-orders-live-dot" aria-label="Live updates" /></div>
      {user && neighborOpportunities.length > 0 && <section className="neighbor-reward-card"><div className="neighbor-reward-heading"><div><strong>Deliver Neighbor Pool Orders</strong><small>Verify a recipient OTP and earn +₹25 Swiggy Cash</small></div><span><Coins size={14} /> ₹{swiggyCashBalance}</span></div>{neighborOpportunities.map((opportunity) => <div className="neighbor-reward-row" key={opportunity.relayOrderId}><div><strong>{opportunity.restaurantName || 'Pool order'}</strong><small>{opportunity.roomNumber} · {opportunity.bagCount || 1} sealed bag</small></div><OtpPinInput value={neighborPin[opportunity.relayOrderId] || ''} onChange={(value) => setNeighborPin((current) => ({ ...current, [opportunity.relayOrderId]: value }))} label="Neighbor delivery OTP" /><button className="small-button" disabled={(neighborPin[opportunity.relayOrderId] || '').length !== 4 || neighborBusy[opportunity.relayOrderId]} onClick={() => verifyNeighbor(opportunity.relayOrderId)}>{neighborBusy[opportunity.relayOrderId] ? 'Verifying…' : 'Verify · +₹25'}</button></div>)}</section>}
      {!user ? <div className="empty-state compact"><span>🧾</span><h3>Sign in to view your orders</h3><p>Your recent orders and gate custody history will appear here once you sign in.</p><Link className="button button-dark" to="/auth" onClick={closeOrdersDrawer}>Sign in</Link></div> : !orders.length && <div className="empty-state compact"><span>🧾</span><h3>No orders yet</h3><p>Your next campus meal will appear here.</p></div>}
      <div className="my-orders-list">{(user ? orders : []).map((order) => {
        const pool = order.flexDropPool
        const custody = order.securityCustody
        const poolState = relayTelemetry?.hostelPoolState || pool
        const remaining = pool?.isPooled ? Math.max(0, Number(pool.poolClosesAt) - now) : 0
        const editable = Boolean(pool?.isPooled && order.status === 'POOL_OPEN_EDITABLE' && remaining > 0)
        const restaurant = restaurants.find((item) => item.id === order.restaurantId || item.restaurantId === order.restaurantId)
        const menu = restaurant?.menu || []
        const progress = pool?.targetCapacity ? Math.min(100, (Number(pool.participantsCount || 0) / pool.targetCapacity) * 100) : 0
        const custodyOrderId = custody?.orderId || order.id
        return <article className="my-order-card" key={order.id}>
          <div className="my-order-card-heading"><div className="my-order-title"><span className="my-order-icon"><PackageCheck size={16} /></span><div><strong>{order.restaurantName || restaurant?.name || 'Campus kitchen'}</strong><small>{order.orderReference || order.id} · {new Date(order.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</small></div></div><span className={`my-order-status ${editable ? 'open' : order.status === 'DELIVERED' || order.status === 'COLLECTED_FROM_GUARD' ? 'delivered' : 'locked'}`}>{editable ? 'Pool open' : order.status === 'COLLECTED_FROM_GUARD' ? 'Collected' : order.status === 'DELIVERED' ? 'Delivered' : custody || order.status === 'AT_GATE_WITH_SECURITY_GUARD' ? 'Guard custody' : 'Preparing'}</span></div>
          {pool?.isPooled && editable && <div className="pool-countdown"><div><strong>⏳ Hostel Pool Open</strong><span>{formatCountdown(remaining)} left to add items with ₹0 pooled delivery</span></div><strong className="pool-timer tabular-nums">{formatCountdown(remaining)}</strong></div>}
          {pool?.isPooled && <GatePoolStatus order={order} poolState={poolState} now={now} />}
          {custody && <div className="relay-custody my-order-custody"><ShieldCheck size={18} /><div><strong>Security Guard Custody</strong><small>{custody.guardName} · {custody.gateName} · {custody.rackSlot}</small>{order.status === 'COLLECTED_FROM_GUARD' || custody.collectionVerified ? <p className="green-text"><CheckCircle2 size={14} /> Collected successfully</p> : <><p>Collection OTP: <b>{custody.collectionOtp}</b>. Show this only to the guard.</p><div className="relay-input-row relay-otp-row"><OtpPinInput value={collectionPin[custodyOrderId] || ''} onChange={(value) => setCollectionPin((current) => ({ ...current, [custodyOrderId]: value }))} label="Collection OTP" /><button className="button button-outline" disabled={(collectionPin[custodyOrderId] || '').length !== 4} onClick={() => verifySecurityCollection(custodyOrderId, collectionPin[custodyOrderId])}><CheckCircle2 size={14} /> Verify collection</button></div></>}</div></div>}
          <div className="my-order-items">{(order.items || []).map((item) => <span key={item.menu_item_id || item.id}>{item.quantity} × {item.name}</span>)}</div>
          {pool?.isPooled && <div className="pool-progress"><div className="pool-progress-heading"><span><Users size={14} /> {pool.participantsCount || 0}/{pool.targetCapacity || 6} hostel mates joined</span><strong>₹0 pooled delivery</strong></div><div className="pool-progress-track"><span style={{ width: `${progress}%` }} /></div>{(pool.members || []).length > 0 && <div className="pool-members">{pool.members.map((member) => <span key={member}><CheckCircle2 size={11} /> {member}</span>)}</div>}</div>}
          <div className="my-order-footer"><strong className="tabular-nums">₹{orderTotal(order)}</strong><span><Clock3 size={13} /> {order.status === 'DELIVERED' || order.status === 'COLLECTED_FROM_GUARD' ? 'Complete' : `${order.eta ?? 5} mins estimated`}</span>{editable && <button className="button button-outline touch-target" onClick={() => setPickerOrderId(pickerOrderId === order.id ? null : order.id)}><Plus size={14} /> Add more items</button>}</div>
          {pickerOrderId === order.id && editable && <div className="pool-add-picker"><div className="pool-add-heading"><strong>Add to this pool</strong><button className="icon-button touch-target" onClick={() => setPickerOrderId(null)} aria-label="Close item picker"><X size={15} /></button></div>{menu.length ? menu.slice(0, 10).map((item) => <div className="pool-add-item" key={item.id || item.menu_item_id}><div><strong>{item.name}</strong><small>₹{item.price} · {item.veg ?? item.isVeg ? 'Veg' : 'Non-Veg'}</small></div><button className="small-button" onClick={() => addItemsToOrder(order.id, item)}><Plus size={13} /> Add</button></div>) : <p className="muted">Menu is syncing for this restaurant. Try again in a moment.</p>}</div>}
        </article>
      })}</div>
    </div>
  </ResponsiveSheet>
}

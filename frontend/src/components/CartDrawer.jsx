import { ChevronRight, Clock3, ShieldCheck, Users } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../context/StoreContext'
import HostelRelayDrawer from './HostelRelayDrawer'
import { useEffect, useState } from 'react'

function Bill({ subtotal, packagingCharge, deliveryFee, platformFee, taxes, total }) {
  return <div className="bill-card"><h3>Bill details</h3><div><span>Item total</span><strong>₹{subtotal}</strong></div><div><span>Packaging charge</span><strong>₹{packagingCharge}</strong></div><div><span>Delivery fee</span><strong className={deliveryFee === 0 ? 'green-text' : ''}>{deliveryFee === 0 ? 'FREE' : `₹${deliveryFee}`}</strong></div><div><span>Platform fee <small>ⓘ</small></span><strong>₹{platformFee}</strong></div><div><span>Taxes &amp; charges</span><strong>₹{taxes}</strong></div><div className="bill-total"><span>To pay</span><strong>₹{total}</strong></div></div>
}

function formatCountdown(milliseconds) {
  const seconds = Math.max(0, Math.ceil(Number(milliseconds || 0) / 1000))
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}

export default function CartDrawer({ children }) {
  const { cart, user, subtotal, packagingCharge, deliveryFee, platformFee, taxes, total, flexDrop, hasOpenPool, guardCustodyRouting, setDeliveryRouting, joinFlexDropPool, refreshFlexDrop, campusAddress, groupPlan } = useStore()
  const [relayOpen, setRelayOpen] = useState(false)
  useEffect(() => { if (user && cart.length) refreshFlexDrop().catch(() => {}) }, [user, cart.length])
  const [now, setNow] = useState(Date.now())
  const navigate = useNavigate()
  const headcount = Number(groupPlan?.constraints?.headcount || 0)
  const splitPeople = headcount > 0 ? headcount : Number(flexDrop?.participantsCount || 1)
  const perPerson = total > 0 ? Math.ceil(total / Math.max(1, splitPeople)) : 0
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  const poolRemaining = flexDrop?.poolRemainingMs ? Math.max(0, Number(flexDrop.poolRemainingMs) - (now - Number(flexDrop.loadedAt || now))) : 0
  const joinPool = () => joinFlexDropPool(1).catch(() => {})

  if (!user || !cart.length) {
    return <aside className="cart-drawer">
      <div className="cart-drawer-body">
        {children}
        <div className="empty-state compact">
          <span>🛒</span>
          <h3>Your cart is empty</h3>
          <p>{user ? 'Add items from a restaurant to view your bill.' : 'Sign in to add items and start an order.'}</p>
          <button className="button button-dark" onClick={() => navigate(user ? '/restaurants' : '/auth')}>{user ? 'Browse restaurants' : 'Sign in'}</button>
        </div>
      </div>
    </aside>
  }

  return <aside className="cart-drawer">
    <div className="cart-drawer-body">
      {children}
      <div className="cart-campus-controls">
        <div className="cart-control-heading"><span><Clock3 size={15} /> Hostel delivery routing</span><small>{campusAddress?.label || 'Hostel Block B · Main Gate #2'}</small></div>
        <div className="cart-routing-toggle" role="group" aria-label="Choose campus delivery routing">
          <button type="button" className={hasOpenPool ? 'active' : ''} onClick={() => setDeliveryRouting(false)}><Clock3 size={13} /> 15-min pool</button>
          <button type="button" className={guardCustodyRouting || !hasOpenPool ? 'active guard' : ''} onClick={() => setDeliveryRouting(true)}><ShieldCheck size={13} /> No pool · guard</button>
        </div>
        {hasOpenPool ? <div className="cart-pool-live"><div><strong>15-minute Hostel Pool is open</strong><small>{formatCountdown(poolRemaining || flexDrop?.poolRemainingMs)} left · {flexDrop?.participantsCount || 0}/{flexDrop?.targetCapacity || 6} participants · student runner relay</small></div><strong className="green-text">₹0 delivery</strong></div> : <div className="cart-custody-fallback"><ShieldCheck size={17} /><div><strong>Security Guard Custody fallback</strong><small>No pool is open. Your tamper-sealed bag will be placed at {flexDrop?.gateName || 'Main Gate #2 Security Cabin'} · <b>Main Gate #2 • Rack B-2</b> with a four-digit collection OTP.</small></div></div>}
        {(hasOpenPool || headcount > 0) && <div className="cart-split-row"><span><Users size={14} /> Per-person UPI split</span><strong className="tabular-nums">₹{perPerson} × {splitPeople}</strong></div>}
        {!hasOpenPool && flexDrop === null && <button className="button button-outline" onClick={joinPool}>Check for an open pool</button>}
        <button className="relay-manage-button touch-target" onClick={() => setRelayOpen(true)}><ShieldCheck size={14} /> Open Pool &amp; Gate Custody</button>
      </div>
      <HostelRelayDrawer open={relayOpen} onClose={() => setRelayOpen(false)} />
    </div>
    <div className="cart-drawer-footer"><div className="cart-coupon-indicator"><span>🏷️ Have a coupon? Save on this order</span><button type="button" onClick={() => navigate('/checkout')}>Apply Coupon</button></div><Bill subtotal={subtotal} packagingCharge={packagingCharge} deliveryFee={deliveryFee} platformFee={platformFee} taxes={taxes} total={total} /><button className="button button-dark full-width touch-target" onClick={() => navigate('/checkout')}>Confirm &amp; Lock Group Order <ChevronRight size={17} /></button></div>
  </aside>
}

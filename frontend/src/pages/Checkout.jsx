import { useEffect, useState } from 'react'
import { ArrowLeft, Briefcase, Check, ChevronRight, Clock3, CreditCard, DoorOpen, Home, MapPin, Plus, ShieldCheck, Smartphone, Users, Wallet, WalletCards } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useStore } from '../context/StoreContext'
import { Bill } from './_shared'

function formatCountdown(milliseconds) {
  const seconds = Math.max(0, Math.ceil(Number(milliseconds || 0) / 1000))
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}

export default function Checkout() {
  const { cart, user, notify, placeOrder, subtotal, packagingCharge, deliveryFee, platformFee, taxes, total, messSkipState, applyCampusCreditsToCart, campusCreditDiscount, payableTotal, flexDrop, hasOpenPool, guardCustodyRouting, setDeliveryRouting, refreshFlexDrop } = useStore()
  const navigate = useNavigate()
  useEffect(() => { refreshFlexDrop().catch(() => {}) }, [])
  const [address, setAddress] = useState('12, 5th Main Road, Indiranagar, Bengaluru')
  const [payment, setPayment] = useState('COD')
  const [coupon, setCoupon] = useState('')
  const [placing, setPlacing] = useState(false)

  if (!cart.length) {
    return <div className="page-container empty-state checkout-empty"><span>🛒</span><h3>Your cart is empty</h3><Link className="button button-dark" to="/restaurants">Find food</Link></div>
  }

  const finalPayable = payableTotal ?? total
  const submit = async () => {
    if (payment !== 'COD') {
      notify('Online payments require Razorpay test keys. Choose cash on delivery for this local preview.', 'error')
      return
    }
    setPlacing(true)
    const order = await placeOrder({ address, paymentMethod: payment, coupon })
    notify(`Order ${order.id} placed — arriving in 5 mins!`)
    navigate(`/orders/${order.id}`)
  }

  return <div className="page-container checkout-page">
    <Link className="back-link" to="/cart"><ArrowLeft size={16} /> Back to cart</Link>
    <div className="checkout-layout">
      <div className="checkout-main">
        <div className="checkout-heading"><div><p className="eyebrow">Almost there</p><h1>Complete your order</h1></div><span className="secure-label"><ShieldCheck size={15} /> Secure checkout</span></div>
        <section className="checkout-card"><div className="checkout-section-heading"><span className="step-number">1</span><div><h3>Delivery address</h3><p>Where should we bring your food?</p></div></div><label className="address-option selected"><input type="radio" checked readOnly /><Home size={18} /><span><strong>Home</strong><small>{address}</small></span><Check size={17} /></label><button className="add-address" onClick={() => notify('Address book is ready — add your first saved address from Profile.')}><Plus size={16} /> Add a new address</button></section>
        <section className="checkout-card"><div className="checkout-section-heading"><span className="step-number">2</span><div><h3>Offers &amp; coupons</h3><p>Have a code? Make this meal even better.</p></div></div><div className="coupon-input"><input value={coupon} onChange={(e) => setCoupon(e.target.value.toUpperCase())} placeholder="Enter coupon code" /><button onClick={() => coupon ? notify(`${coupon} applied`) : notify('Enter a coupon code first', 'error')}>Apply</button></div><div className="suggested-coupon" onClick={() => setCoupon('CRUMB100')}><span><strong>CRUMB100</strong><small>Flat ₹100 off above ₹499</small></span><button>Apply</button></div></section>
        <section className="checkout-card"><div className="checkout-section-heading"><span className="step-number">3</span><div><h3>Payment method</h3><p>All transactions are safe and encrypted.</p></div></div><div className="payment-options">{[['UPI', Smartphone, 'Google Pay, PhonePe & more'], ['Card', CreditCard, 'Credit or debit card'], ['COD', WalletCards, 'Pay when your food arrives']].map(([value, Icon, note]) => <button className={`payment-option ${payment === value ? 'selected' : ''}`} onClick={() => setPayment(value)} key={value}><Icon size={19} /><span><strong>{value === 'COD' ? 'Cash on delivery' : value}</strong><small>{note}</small></span>{payment === value && <Check size={17} />}</button>)}</div><div className="test-mode-note"><ShieldCheck size={15} /><span>{payment === 'COD' ? 'No payment is collected until your order arrives.' : 'Test mode: payment handoff is ready when Razorpay keys are configured.'}</span></div></section>
        <section className="checkout-card">
          <div className="checkout-section-heading">
            <span className="step-number">4</span>
            <div>
              <h3>Hostel Pool &amp; Guard Custody</h3>
              <p>One live routing decision for every campus order.</p>
            </div>
          </div>
          <div className="checkout-routing-toggle" role="group" aria-label="Choose campus delivery routing">
            <button type="button" className={hasOpenPool ? 'active' : ''} onClick={() => setDeliveryRouting(false)}><Clock3 size={13} /> 15-min pool · ₹0</button>
            <button type="button" className={guardCustodyRouting || !hasOpenPool ? 'active guard' : ''} onClick={() => setDeliveryRouting(true)}><ShieldCheck size={13} /> No pool · guard</button>
          </div>
          {hasOpenPool ? (
            <div className="checkout-pool-live">
              <div className="checkout-pool-live-heading"><Users size={18} /><div><strong>15-minute Hostel Pool is open</strong><small>{flexDrop?.gateName || 'Hostel Block B'} · {flexDrop?.participantsCount || 0}/{flexDrop?.targetCapacity || 3} participants</small></div><span className="green-text">₹0 delivery</span></div>
              <div className="checkout-pool-benefits"><span><Clock3 size={14} /> {formatCountdown(flexDrop?.poolRemainingMs)} left</span><span>Save ₹35</span><span>₹{Math.ceil(finalPayable / Math.max(1, Number(flexDrop?.participantsCount || 1)))} / person UPI split</span></div>
            </div>
          ) : (
            <div className="checkout-guard-fallback"><ShieldCheck size={19} /><div><strong>Security guard handover</strong><small>No pool is open. Your sealed order will wait at <b>Main Gate #2 • Rack B-2</b>.</small><small>A four-digit collection OTP is generated after confirmation and appears in My Orders.</small></div><span>₹35 route</span></div>
          )}
          <div className="pool-switch-strip">
            <span>{hasOpenPool ? 'Add more before the pool closes:' : 'Need to review custody details:'}</span>
            <div>
              <Link to="/pool-hub?role=picker" className="small-button"><DoorOpen size={13} /> Pool Hub</Link>
              <Link to="/orders" className="small-button outline"><Briefcase size={13} /> My Orders</Link>
            </div>
          </div>
        </section>
      </div>
      <aside className="checkout-sidebar">
        <div className="order-summary">
          <h3>Your order</h3>
          <p className="muted">{cart.length} items · {cart.reduce((s, i) => s + i.quantity, 0)} total quantity · Arriving in 5 mins</p>
          {cart.map((item) => <div className="summary-item" key={item.id}><span>{item.quantity} × {item.name}</span><strong>₹{item.price * item.quantity}</strong></div>)}
          {user && messSkipState?.campusCredits > 0 && (
            <label className={`mess-checkout-toggle ${messSkipState.applyCreditsToCart ? 'active' : ''}`}>
              <span className="mess-checkout-toggle-copy">
                <Wallet size={15} />
                <span>
                  <strong>Use Mess-Skip Campus Credits (₹{messSkipState.campusCredits} available)</strong>
                  <small>{messSkipState.applyCreditsToCart && campusCreditDiscount > 0 ? `Instant -₹${campusCreditDiscount} applied` : 'Redeem directly from your Campus Wallet'}</small>
                </span>
              </span>
              <input
                type="checkbox"
                checked={Boolean(messSkipState.applyCreditsToCart)}
                onChange={(event) => applyCampusCreditsToCart(event.target.checked)}
              />
            </label>
          )}
          <Bill subtotal={subtotal} packagingCharge={packagingCharge} deliveryFee={deliveryFee} platformFee={platformFee} taxes={taxes} total={finalPayable} />
          {campusCreditDiscount > 0 && (
            <div className="mess-checkout-discount">
              <span>Mess-Skip Campus Credits</span>
              <strong className="tabular-nums">-₹{campusCreditDiscount}</strong>
            </div>
          )}
          <button className="button button-dark full-width" disabled={placing} onClick={submit}>{placing ? 'Placing your order…' : `Place order · ₹${finalPayable}`} <ChevronRight size={17} /></button>
        </div>
      </aside>
    </div>
  </div>
}

import { useState } from 'react'
import { ArrowLeft, Briefcase, Check, ChevronRight, CreditCard, DoorOpen, Home, MapPin, Plus, ShieldCheck, Smartphone, Users, Wallet, WalletCards } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useStore } from '../context/StoreContext'
import { Bill } from './_shared'

export default function Checkout() {
  const { cart, user, notify, placeOrder, subtotal, packagingCharge, deliveryFee, platformFee, taxes, total, messSkipState, applyCampusCreditsToCart, campusCreditDiscount, payableTotal, availablePools, selectedPoolOption, selectPoolOption } = useStore()
  const navigate = useNavigate()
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
              <h3>Pool Delivery / Collect From Pool</h3>
              <p>Join an open 2–3 order pool, start a new pool, or choose standard individual delivery.</p>
            </div>
          </div>
          <div className="pool-selector-list">
            {availablePools.map((pool) => {
              const active = selectedPoolOption?.mode === 'join' && selectedPoolOption?.poolId === pool.poolId
              return (
                <button
                  type="button"
                  key={pool.poolId}
                  className={`pool-selector-option ${active ? 'selected' : ''}`}
                  onClick={() => selectPoolOption({ mode: 'join', poolId: pool.poolId, label: pool.label })}
                >
                  <Users size={16} />
                  <span>
                    <strong>{pool.label}</strong>
                    <small>{pool.slotsFilled}/{pool.targetCapacity} slots filled · Est. {pool.etaMins} mins</small>
                  </span>
                  {active && <Check size={16} />}
                </button>
              )
            })}
            <button
              type="button"
              className={`pool-selector-option ${selectedPoolOption?.mode === 'create' ? 'selected' : ''}`}
              onClick={() => selectPoolOption({ mode: 'create', poolId: `POOL-${Date.now().toString(36).toUpperCase()}`, label: 'New 3-Order Pool · Your Drop Point' })}
            >
              <Plus size={16} />
              <span>
                <strong>Start a New 2–3 Order Pool</strong>
                <small>Become Primary Picker &amp; earn +₹25 Swiggy Cash</small>
              </span>
              {selectedPoolOption?.mode === 'create' && <Check size={16} />}
            </button>
            <button
              type="button"
              className={`pool-selector-option ${selectedPoolOption?.mode === 'standard' ? 'selected' : ''}`}
              onClick={() => selectPoolOption({ mode: 'standard', poolId: null, label: 'Standard Individual Delivery' })}
            >
              <Home size={16} />
              <span>
                <strong>Standard Individual Delivery</strong>
                <small>Deliver directly without pooling</small>
              </span>
              {selectedPoolOption?.mode === 'standard' && <Check size={16} />}
            </button>
          </div>
          <div className="pool-switch-strip">
            <span>Switch to Pool Hub:</span>
            <div>
              <Link to="/pool-hub?role=picker" className="small-button"><DoorOpen size={13} /> At the Door (Picker)</Link>
              <Link to="/pool-hub?role=workspace" className="small-button outline"><Briefcase size={13} /> Workspace Delivery</Link>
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

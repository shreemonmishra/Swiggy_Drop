import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ChevronDown, Compass, HelpCircle, LogOut, MapPin, PackageCheck, Search, ShieldCheck, ShoppingBag, Sparkles, Tag, UserRound, Users, Wallet, X } from 'lucide-react'
import { useStore } from '../context/StoreContext'
import CampusHub from './CampusHub'
import MyOrdersDrawer from './MyOrdersDrawer'

export default function Header() {
  const { cart, location, setLocation, user, signOut, notify, orders, openOrdersDrawer, swiggyCashBalance } = useStore()
  const openPoolCount = user ? orders.filter((order) => order.status === 'POOL_OPEN_EDITABLE' && order.flexDropPool?.isPooled).length : 0
  const cartItemCount = user ? cart.reduce((sum, item) => sum + Number(item.quantity || 0), 0) : 0
  const totalNotifications = openPoolCount + cartItemCount

  const [locationOpen, setLocationOpen] = useState(false)
  const [locationInput, setLocationInput] = useState('')
  const [query, setQuery] = useState('')
  const [accountOpen, setAccountOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const accountMenuRef = useRef(null)
  const accountTriggerRef = useRef(null)

  const navigate = useNavigate()
  const current = useLocation()
  const locationChoices = ['Indiranagar, Bengaluru', 'Koramangala, Bengaluru', 'HSR Layout, Bengaluru', 'Jayanagar, Bengaluru', 'Whitefield, Bengaluru']

  const submitSearch = (event) => { event.preventDefault(); if (query.trim()) navigate(`/search?q=${encodeURIComponent(query.trim())}`) }
  const chooseLocation = (next) => { setLocation(next); setLocationOpen(false); notify(`Delivering to ${next}`) }

  useEffect(() => {
    setAccountOpen(false)
  }, [current.pathname, user])

  useEffect(() => {
    const openLocation = () => setLocationOpen(true)
    window.addEventListener('crumbly:open-location', openLocation)
    return () => window.removeEventListener('crumbly:open-location', openLocation)
  }, [])

  useEffect(() => {
    if (!accountOpen) return undefined
    const handlePointerDown = (event) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(event.target)) {
        setAccountOpen(false)
      }
    }
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setAccountOpen(false)
        accountTriggerRef.current?.focus()
      }
    }
    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [accountOpen])

  useEffect(() => {
    if (!helpOpen) return undefined
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setHelpOpen(false)
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [helpOpen])

  const handleDropdownKeyDown = (event) => {
    const items = Array.from(accountMenuRef.current?.querySelectorAll('[role="menuitem"]') || [])
    if (!items.length) return
    const index = items.indexOf(document.activeElement)
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      items[(index + 1) % items.length]?.focus()
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      items[(index - 1 + items.length) % items.length]?.focus()
    } else if (event.key === 'Home') {
      event.preventDefault()
      items[0]?.focus()
    } else if (event.key === 'End') {
      event.preventDefault()
      items[items.length - 1]?.focus()
    }
  }

  const handleSignOut = () => {
    setAccountOpen(false)
    signOut()
    navigate('/')
  }

  const firstName = user?.name?.trim()?.split(/\s+/)[0] || 'Account'

  return <>
    <header className="site-header">
      <div className="header-inner">
        <Link to="/" className="brand" aria-label="Crumbly home"><span className="brand-mark">c</span><span>crumbly<span className="brand-dot">.</span></span></Link>
        <button className="location-picker" onClick={() => setLocationOpen(true)} aria-label="Change delivery location"><MapPin size={17} fill="currentColor" /><span className="location-label">Deliver to</span><strong>{location.split(',')[0]}</strong><ChevronDown size={15} /></button>
        <form className="global-search" onSubmit={submitSearch}><Search size={18} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search for dishes or restaurants" aria-label="Search" /></form>
        <CampusHub />
        <div className="campus-nav-pills" aria-label="Campus feature shortcuts">
          <Link to="/craving-ai" className={`campus-hub-trigger ${current.pathname === '/craving-ai' ? 'active' : ''}`}>
            <Sparkles size={15} />
            <span>Craving-to-Cart AI</span>
          </Link>
          <Link to="/mess-ledger" className={`campus-hub-trigger ${current.pathname === '/mess-ledger' ? 'active' : ''}`}>
            <Wallet size={15} />
            <span>Mess-Skip Ledger</span>
          </Link>
          <Link to="/hostel-splits" className={`campus-hub-trigger ${current.pathname === '/hostel-splits' ? 'active' : ''}`}>
            <Users size={15} />
            <span>Hostel Drops &amp; Splits</span>
          </Link>
        </div>
        <nav className="desktop-nav" aria-label="Primary navigation">
          <Link to="/offers"><Tag size={18} />Offers <span className="new-pill">NEW</span></Link>
          {user ? (
            <div className="account-menu-wrap" ref={accountMenuRef}>
              <button
                ref={accountTriggerRef}
                type="button"
                className={`account-trigger ${accountOpen ? 'open' : ''}`}
                onClick={() => setAccountOpen((open) => !open)}
                aria-expanded={accountOpen}
                aria-haspopup="menu"
                aria-label="Account menu"
              >
                <span className="account-avatar" aria-hidden="true">{firstName[0]?.toUpperCase() || 'U'}</span>
                <span className="account-trigger-name">{firstName}</span>
                <span className="wallet-badge" title="Swiggy Cash balance"><Wallet size={12} /> ₹{swiggyCashBalance}</span>
                {totalNotifications > 0 && <span className="account-trigger-badge">{totalNotifications}</span>}
                <ChevronDown size={15} className="account-chevron" />
              </button>
              {accountOpen && (
                <div className="account-dropdown" role="menu" aria-label="Account options" onKeyDown={handleDropdownKeyDown}>
                  <div className="account-dropdown-header">
                    <strong>{user.name}</strong>
                    <small>{user.email}</small>
                  </div>
                  <Link className="account-dropdown-item" role="menuitem" to="/profile" onClick={() => setAccountOpen(false)}>
                    <UserRound size={16} />
                    <span>Profile / Account</span>
                  </Link>
                  <button
                    type="button"
                    className="account-dropdown-item"
                    role="menuitem"
                    onClick={() => { setAccountOpen(false); openOrdersDrawer() }}
                  >
                    <PackageCheck size={16} />
                    <span>My Orders</span>
                    {(openPoolCount > 0 || orders.length > 0) && (
                      <span className="dropdown-badge">{openPoolCount > 0 ? openPoolCount : orders.length}</span>
                    )}
                  </button>
                  <Link className="account-dropdown-item" role="menuitem" to="/cart" onClick={() => setAccountOpen(false)}>
                    <ShoppingBag size={16} />
                    <span>Cart</span>
                    {cartItemCount > 0 && <span className="dropdown-badge">{cartItemCount}</span>}
                  </Link>
                  <button
                    type="button"
                    className="account-dropdown-item"
                    role="menuitem"
                    onClick={() => { setAccountOpen(false); setHelpOpen(true) }}
                  >
                    <HelpCircle size={16} />
                    <span>Help &amp; Support</span>
                  </button>
                  <div className="account-dropdown-divider" role="separator" />
                  <button
                    type="button"
                    className="account-dropdown-item danger"
                    role="menuitem"
                    onClick={handleSignOut}
                  >
                    <LogOut size={16} />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link to="/auth" className="header-signin-button"><UserRound size={17} />Sign In</Link>
          )}
        </nav>
        {user ? (
          <Link to="/cart" className="mobile-cart" aria-label="Cart">
            <ShoppingBag size={20} />
            {cartItemCount > 0 && <span className="cart-badge">{cartItemCount}</span>}
          </Link>
        ) : (
          <Link to="/auth" className="mobile-signin-link">Sign In</Link>
        )}
      </div>
    </header>
    <MyOrdersDrawer />
    {locationOpen && <div className="modal-backdrop" onClick={() => setLocationOpen(false)}><div className="location-modal" onClick={(e) => e.stopPropagation()}>
      <div className="modal-heading"><div><p className="eyebrow">Your delivery spot</p><h3>Where should we drop it?</h3></div><button className="icon-button" onClick={() => setLocationOpen(false)} aria-label="Close location modal"><X size={19} /></button></div>
      <div className="location-search"><Search size={17} /><input autoFocus value={locationInput} onChange={(e) => setLocationInput(e.target.value)} placeholder="Search area, street or landmark" /></div>
      <button className="detect-location" onClick={() => chooseLocation('Current location, Bengaluru')}><Compass size={18} /><span><strong>Use current location</strong><small>Allow location access for better suggestions</small></span></button>
      <div className="saved-location-list"><p className="section-label">Popular around you</p>{locationChoices.filter((place) => place.toLowerCase().includes(locationInput.toLowerCase())).map((place) => <button key={place} onClick={() => chooseLocation(place)}><MapPin size={16} /><span>{place}</span></button>)}</div>
    </div></div>}
    {helpOpen && <div className="modal-backdrop" onClick={() => setHelpOpen(false)}><div className="location-modal help-modal" role="dialog" aria-modal="true" aria-labelledby="help-modal-title" onClick={(e) => e.stopPropagation()}>
      <div className="modal-heading"><div><p className="eyebrow">24/7 Campus Support</p><h3 id="help-modal-title">Help &amp; Support</h3></div><button className="icon-button" onClick={() => setHelpOpen(false)} aria-label="Close help modal"><X size={19} /></button></div>
      <div className="help-modal-list">
        <div className="help-modal-card"><PackageCheck size={18} /><div><strong>Order &amp; Hostel Pool Support</strong><p>Track active FlexDrop pools or add items before the 15-minute batch closes from My Orders.</p></div></div>
        <div className="help-modal-card"><ShieldCheck size={18} /><div><strong>Security Gate Custody OTP</strong><p>When no pool is open, collect your tamper-sealed order at Main Gate #2 Security Cabin using your 4-digit OTP.</p></div></div>
        <div className="help-modal-card"><HelpCircle size={18} /><div><strong>Payments &amp; Refunds</strong><p>Need help with a split UPI bill or order modification? Review your receipts in Orders.</p></div></div>
      </div>
      <div className="help-modal-actions">
        <Link className="button button-dark" to="/orders" onClick={() => setHelpOpen(false)}>Go to Orders</Link>
        <button type="button" className="button button-outline" onClick={() => setHelpOpen(false)}>Close</button>
      </div>
    </div></div>}
    <div className="mobile-bottom-nav">
      <Link className={current.pathname === '/' ? 'active' : ''} to="/"><Compass size={20} /><span>Home</span></Link>
      <Link className={current.pathname === '/search' ? 'active' : ''} to="/search"><Search size={20} /><span>Search</span></Link>
      {user ? (
        <>
          <button className="mobile-orders-button" onClick={openOrdersDrawer}><ShoppingBag size={20} /><span>My Orders{openPoolCount > 0 ? ` · ${openPoolCount}` : ''}</span></button>
          <Link className={current.pathname === '/profile' ? 'active' : ''} to="/profile"><UserRound size={20} /><span>Account</span></Link>
        </>
      ) : (
        <>
          <Link className={current.pathname === '/offers' ? 'active' : ''} to="/offers"><Tag size={20} /><span>Offers</span></Link>
          <Link className={current.pathname === '/auth' ? 'active' : ''} to="/auth"><UserRound size={20} /><span>Sign In</span></Link>
        </>
      )}
    </div>
  </>
}

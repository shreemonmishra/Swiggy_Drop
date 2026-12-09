import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ChevronDown, Compass, HelpCircle, MapPin, PackageCheck, Search, ShoppingBag, Tag, UserRound, X } from 'lucide-react'
import { useStore } from '../context/StoreContext'
import CampusHub from './CampusHub'
import MyOrdersDrawer from './MyOrdersDrawer'

export default function Header() {
  const { cart, location, setLocation, user, signOut, notify, orders, openOrdersDrawer } = useStore()
  const openPoolCount = orders.filter((order) => order.status === 'POOL_OPEN_EDITABLE' && order.flexDropPool?.isPooled).length
  const [locationOpen, setLocationOpen] = useState(false)
  const [locationInput, setLocationInput] = useState('')
  const [query, setQuery] = useState('')
  const navigate = useNavigate()
  const current = useLocation()
  const locationChoices = ['Indiranagar, Bengaluru', 'Koramangala, Bengaluru', 'HSR Layout, Bengaluru', 'Jayanagar, Bengaluru', 'Whitefield, Bengaluru']
  const submitSearch = (event) => { event.preventDefault(); if (query.trim()) navigate(`/search?q=${encodeURIComponent(query.trim())}`) }
  const chooseLocation = (next) => { setLocation(next); setLocationOpen(false); notify(`Delivering to ${next}`) }
  return <>
    <header className="site-header">
      <div className="header-inner">
        <Link to="/" className="brand" aria-label="Crumbly home"><span className="brand-mark">c</span><span>crumbly<span className="brand-dot">.</span></span></Link>
        <button className="location-picker" onClick={() => setLocationOpen(true)} aria-label="Change delivery location"><MapPin size={17} fill="currentColor" /><span className="location-label">Deliver to</span><strong>{location.split(',')[0]}</strong><ChevronDown size={15} /></button>
        <form className="global-search" onSubmit={submitSearch}><Search size={18} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search for dishes or restaurants" aria-label="Search" /></form>
        <CampusHub />
        <nav className="desktop-nav">
          <Link to="/offers"><Tag size={18} />Offers <span className="new-pill">NEW</span></Link>
          <button className="nav-button my-orders-nav-button" onClick={openOrdersDrawer}><PackageCheck size={18} /><span className="my-orders-pulse" />My Orders{openPoolCount > 0 && <span className="my-orders-badge">{openPoolCount}</span>}</button>
          <Link to="/orders"><HelpCircle size={18} />Help</Link>
          {user ? <button className="nav-button" onClick={() => { signOut(); navigate('/') }}><UserRound size={18} />{user.name.split(' ')[0]}</button> : <Link to="/auth"><UserRound size={18} />Sign in</Link>}
          <Link to="/cart" className="cart-link"><ShoppingBag size={19} />Cart{cart.length > 0 && <span className="cart-badge">{cart.reduce((sum, item) => sum + item.quantity, 0)}</span>}</Link>
        </nav>
        <Link to="/cart" className="mobile-cart"><ShoppingBag size={20} />{cart.length > 0 && <span className="cart-badge">{cart.reduce((sum, item) => sum + item.quantity, 0)}</span>}</Link>
      </div>
    </header>
    <MyOrdersDrawer />
    {locationOpen && <div className="modal-backdrop" onClick={() => setLocationOpen(false)}><div className="location-modal" onClick={(e) => e.stopPropagation()}>
      <div className="modal-heading"><div><p className="eyebrow">Your delivery spot</p><h3>Where should we drop it?</h3></div><button className="icon-button" onClick={() => setLocationOpen(false)}><X size={19} /></button></div>
      <div className="location-search"><Search size={17} /><input autoFocus value={locationInput} onChange={(e) => setLocationInput(e.target.value)} placeholder="Search area, street or landmark" /></div>
      <button className="detect-location" onClick={() => chooseLocation('Current location, Bengaluru')}><Compass size={18} /><span><strong>Use current location</strong><small>Allow location access for better suggestions</small></span></button>
      <div className="saved-location-list"><p className="section-label">Popular around you</p>{locationChoices.filter((place) => place.toLowerCase().includes(locationInput.toLowerCase())).map((place) => <button key={place} onClick={() => chooseLocation(place)}><MapPin size={16} /><span>{place}</span></button>)}</div>
    </div></div>}
    <div className="mobile-bottom-nav"><Link className={current.pathname === '/' ? 'active' : ''} to="/"><Compass size={20} /><span>Home</span></Link><Link className={current.pathname === '/search' ? 'active' : ''} to="/search"><Search size={20} /><span>Search</span></Link><button className="mobile-orders-button" onClick={openOrdersDrawer}><ShoppingBag size={20} /><span>My Orders{openPoolCount > 0 ? ` · ${openPoolCount}` : ''}</span></button><Link className={current.pathname === '/profile' ? 'active' : ''} to="/profile"><UserRound size={20} /><span>Account</span></Link></div>
  </>
}

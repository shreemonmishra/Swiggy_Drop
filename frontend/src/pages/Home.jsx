import { useMemo, useState } from 'react'
import { ArrowRight, ChevronRight, Clock3, Flame, GraduationCap, MapPin, MoonStar, PackageCheck, Percent, Search, ShieldCheck, ShoppingBag, Sparkles, Store, Tag, UserRound, Users, Utensils } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { categories, offers } from '../data/catalogue'
import { useStore } from '../context/StoreContext'
import CategoryStrip from '../components/CategoryStrip'
import RestaurantCard from '../components/RestaurantCard'
import GroupOrderModal from '../components/GroupOrderModal'
import HostelRelayDrawer from '../components/HostelRelayDrawer'
import ExamSurvivalCard from '../components/ExamSurvivalCard'
import FlexDropSheet from '../components/FlexDropSheet'
import ResponsiveSheet from '../components/ui/ResponsiveSheet'

const VERTICAL_TABS = [
  { id: 'food', label: 'Food', icon: Utensils, placeholder: "Try 'Biryani', 'Sweets' or 'Dosa'" },
  { id: 'instamart', label: 'Instamart', icon: ShoppingBag, placeholder: "Search 'Exam Night', 'Maggi' or 'Coffee'" },
  { id: 'dineout', label: 'Dineout', icon: Store, placeholder: "Discover campus hangouts & cafes" },
  { id: 'group', label: 'Group Order', icon: Users, placeholder: "Search combos for 4+ friends" }
]

const SUB_FILTERS = [
  { id: 'all', label: 'All', icon: Sparkles },
  { id: 'store99', label: '₹99 Store', icon: Tag },
  { id: 'large', label: 'Large Orders', icon: Users },
  { id: 'new', label: 'New', icon: Flame },
  { id: 'offers', label: 'Offers', icon: Percent }
]

const CAMPUS_FEATURES = [
  { id: 'group', title: 'Group Order & Split', stripTitle: 'AI Group Order', description: 'Pick mixed Veg/Non-Veg combos under budget & split UPI', icon: Users },
  { id: 'flexdrop', title: 'Hostel FlexDrop', description: 'Pool with your hostel block for ₹0 delivery', icon: PackageCheck },
  { id: 'relay', title: 'Hostel Relay', stripTitle: 'Hostel Relay ₹50 Bounty', description: 'Deliver 2 neighbor bags from the gate & earn ₹50 credit', icon: ShieldCheck },
  { id: 'exam', title: 'Exam Night Survival', description: 'Late-night under-₹299 Instamart kits & hostel fallback', icon: MoonStar }
]

export default function Home() {
  const { restaurants, location, user, cart, openOrdersDrawer } = useStore()
  const [activeVertical, setActiveVertical] = useState('food')
  const [activeSubFilter, setActiveSubFilter] = useState('all')
  const [vegOnly, setVegOnly] = useState(false)
  const [heroQuery, setHeroQuery] = useState('')
  const [activeCampusFeature, setActiveCampusFeature] = useState(null)
  const navigate = useNavigate()

  const activeVerticalMeta = VERTICAL_TABS.find((tab) => tab.id === activeVertical) || VERTICAL_TABS[0]
  const cartCount = user ? cart.reduce((sum, item) => sum + Number(item.quantity || 0), 0) : 0

  const filteredRestaurants = useMemo(() => {
    return restaurants.filter((restaurant) => {
      if (vegOnly && !restaurant.veg && !restaurant.menu?.some((item) => item.veg || item.isVeg)) return false
      if (activeSubFilter === 'store99') {
        return restaurant.priceForTwo <= 450 || restaurant.menu?.some((item) => Number(item.price) <= 149)
      }
      if (activeSubFilter === 'large') {
        return restaurant.cuisines?.some((c) => /biryani|north indian|chinese|pizza/i.test(c)) || (restaurant.menu?.length || 0) >= 3
      }
      if (activeSubFilter === 'new') {
        return restaurant.tags?.some((tag) => /new/i.test(tag)) || restaurant.rating >= 4.5
      }
      if (activeSubFilter === 'offers') {
        return Boolean(restaurant.offer || restaurant.offerTag)
      }
      return true
    })
  }, [restaurants, vegOnly, activeSubFilter])

  const submitHeroSearch = (event) => {
    event.preventDefault()
    if (activeVertical === 'instamart') {
      setActiveCampusFeature('exam')
      return
    }
    if (activeVertical === 'group') {
      setActiveCampusFeature('group')
      return
    }
    const trimmed = heroQuery.trim()
    if (trimmed) navigate(`/search?q=${encodeURIComponent(trimmed)}${vegOnly ? '&veg=1' : ''}`)
    else navigate(`/restaurants${vegOnly ? '?veg=1' : ''}`)
  }

  const handleVerticalSelect = (tabId) => {
    setActiveVertical(tabId)
    if (tabId === 'instamart') setActiveCampusFeature('exam')
    else if (tabId === 'group') setActiveCampusFeature('group')
  }

  const handleSubFilterSelect = (filterId) => {
    setActiveSubFilter(filterId)
    if (filterId === 'large') setActiveCampusFeature('group')
  }

  return <div>
    <section className="swiggy-hero">
      <div className="page-container swiggy-hero-inner">
        <div className="swiggy-hero-topbar">
          <button
            type="button"
            className="hero-location-pill"
            onClick={() => window.dispatchEvent(new CustomEvent('crumbly:open-location'))}
          >
            <MapPin size={16} />
            <span>
              <strong>{user ? `${user.name.split(' ')[0]} · ` : ''}{location.split(',')[0]}</strong>
              <small>{location}</small>
            </span>
            <ChevronRight size={15} />
          </button>
          <div className="hero-account-actions">
            {user ? (
              <button type="button" className="hero-account-pill" onClick={openOrdersDrawer}>
                <UserRound size={15} />
                <span>{user.name.split(' ')[0]}</span>
                {cartCount > 0 && <b>{cartCount} in cart</b>}
              </button>
            ) : (
              <Link to="/auth" className="hero-account-pill">
                <UserRound size={15} />
                <span>Sign In</span>
              </Link>
            )}
          </div>
        </div>

        <div className="vertical-tab-strip" role="tablist" aria-label="Service verticals">
          {VERTICAL_TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={activeVertical === id}
              className={`vertical-tab ${activeVertical === id ? 'active' : ''}`}
              onClick={() => handleVerticalSelect(id)}
            >
              <Icon size={16} />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <div className="hero-search-row">
          <form className="hero-search-box" onSubmit={submitHeroSearch}>
            <Search size={18} />
            <input
              value={heroQuery}
              onChange={(event) => setHeroQuery(event.target.value)}
              placeholder={activeVerticalMeta.placeholder}
              aria-label="Search food, sweets, or restaurants"
            />
            <button type="submit" className="hero-search-submit">Search</button>
          </form>
          <button
            type="button"
            className={`veg-toggle-pill ${vegOnly ? 'active' : ''}`}
            aria-pressed={vegOnly}
            onClick={() => setVegOnly((value) => !value)}
          >
            <span className="veg-dot-box" aria-hidden="true"><i /></span>
            <span>VEG</span>
          </button>
        </div>

        <div className="subfilter-tabs" role="tablist" aria-label="Discovery filters">
          {SUB_FILTERS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={activeSubFilter === id}
              className={`subfilter-tab ${activeSubFilter === id ? 'active' : ''}`}
              onClick={() => handleSubFilterSelect(id)}
            >
              <Icon size={15} />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <div className="hero-greeting-row">
          <div>
            <span className="hero-kicker light-kicker"><Sparkles size={13} /> Campus &amp; neighbourhood favourites</span>
            <h1>Welcome, foodie!</h1>
            <p>Cravings sorted fast around {location.split(',')[0]} — with hostel gate batching &amp; zero checkout shock.</p>
          </div>
          <Link className="hero-explore-link" to="/restaurants">Explore all kitchens <ArrowRight size={16} /></Link>
        </div>

        <div className="promo-bento-grid">
          <Link to="/offers" className="promo-bento-card promo-bento-tall">
            <span className="promo-chip">LIMITED DEAL</span>
            <h2>Get 70% OFF</h2>
            <p>On your cravings! Top-rated campus kitchens &amp; midnight bowls.</p>
            <span className="promo-cta">Grab offer <ArrowRight size={15} /></span>
          </Link>
          <div className="promo-bento-stack">
            <button
              type="button"
              className="promo-bento-card promo-bento-compact promo-free-delivery"
              onClick={() => setActiveCampusFeature('flexdrop')}
            >
              <div>
                <span className="promo-chip">HOSTEL FLEXDROP</span>
                <h3>Free Delivery</h3>
                <p>Pool with your hostel block for ₹0 gate drop</p>
              </div>
              <span className="promo-arrow"><PackageCheck size={20} /></span>
            </button>
            <Link to="/search?q=Dosa" className="promo-bento-card promo-bento-compact promo-store99">
              <div>
                <span className="promo-chip">POCKET FRIENDLY</span>
                <h3>₹99 Store</h3>
                <p>Meals At ₹99 · Fresh bowls, dosas &amp; snacks</p>
              </div>
              <span className="promo-arrow"><Tag size={20} /></span>
            </Link>
          </div>
        </div>

        <div className="secondary-offer-banner">
          <div>
            <span className="secondary-offer-tag">MEGA SAVER · CODE CRUMB100</span>
            <strong>Get flat ₹200 OFF*</strong>
            <small>On group orders &amp; campus combos above ₹499</small>
          </div>
          <Link to="/restaurants" className="secondary-offer-cta">ORDER NOW <ArrowRight size={15} /></Link>
        </div>
      </div>
    </section>

    <section className="page-container section-pad"><div className="section-heading"><div><p className="eyebrow">Your shortcut to delicious</p><h2>What are you in the mood for?</h2></div><Link className="round-arrow" to="/restaurants"><ArrowRight size={18} /></Link></div><CategoryStrip categories={categories} /></section>

    <section className="soft-section"><div className="page-container section-pad"><div className="section-heading"><div><p className="eyebrow">Curated for you</p><h2>Top picks near {location.split(',')[0]}{vegOnly ? ' · Pure Veg' : ''}</h2></div><Link className="inline-link" to="/restaurants">See all <ArrowRight size={15} /></Link></div><div className="restaurant-grid">{filteredRestaurants.slice(0, 4).map((restaurant) => <RestaurantCard restaurant={restaurant} key={restaurant.id} />)}</div>{!filteredRestaurants.length && <div className="empty-state compact"><span>🥗</span><h3>No matching kitchens</h3><p>Try turning off the VEG filter or switching to All.</p><button type="button" className="button button-outline" onClick={() => { setVegOnly(false); setActiveSubFilter('all') }}>Reset filters</button></div>}</div></section>

    <section className="page-container section-pad"><div className="offer-header"><div><p className="eyebrow">A little extra joy</p><h2>Offers worth sharing</h2></div><Link to="/offers" className="inline-link">View all <ArrowRight size={15} /></Link></div><div className="offer-grid">{offers.map((offer) => <Link to={`/offers#${offer.code}`} className={`offer-card offer-${offer.color}`} key={offer.code}><span className="offer-icon">%</span><div><span className="offer-code">{offer.code}</span><h3>{offer.title}</h3><p>{offer.detail}</p></div><ChevronRight className="offer-arrow" size={18} /></Link>)}</div></section>

    <section className="story-section"><div className="page-container story-grid"><img src="https://images.unsplash.com/photo-1515003197210-e0cd71810b5f?auto=format&fit=crop&w=1000&q=80" alt="Friends enjoying a meal" /><div><p className="eyebrow">More than a meal</p><h2>Little rituals,<br /><em>delivered.</em></h2><p>From your rainy-day biryani to the coffee that starts every Monday, Crumbly helps local food find its way to your table.</p><Link to="/restaurants" className="button button-outline">Meet your neighbourhood <ArrowRight size={16} /></Link></div></div></section>

    <Footer />

    <GroupOrderModal open={activeCampusFeature === 'group'} onClose={() => setActiveCampusFeature(null)} />
    <ResponsiveSheet isOpen={activeCampusFeature === 'flexdrop'} onClose={() => setActiveCampusFeature(null)} eyebrow="Campus Hub · Hostel batching" title="Hostel FlexDrop"><FlexDropSheet /></ResponsiveSheet>
    <HostelRelayDrawer open={activeCampusFeature === 'relay'} onClose={() => setActiveCampusFeature(null)} />
    <ExamSurvivalCard open={activeCampusFeature === 'exam'} onClose={() => setActiveCampusFeature(null)} />
  </div>
}

function Footer() { return <footer className="footer"><div className="page-container footer-grid"><div><Link to="/" className="brand footer-brand"><span className="brand-mark">c</span><span>crumbly<span className="brand-dot">.</span></span></Link><p>Neighbourhood food,<br />delivered with care.</p></div><div><h4>Discover</h4><Link to="/restaurants">Restaurants</Link><Link to="/offers">Offers</Link><Link to="/search">Search food</Link></div><div><h4>Company</h4><a href="#about">About Crumbly</a><a href="#contact">Contact</a><a href="#careers">Careers</a></div><div><h4>Let's connect</h4><p className="muted">We are always one hello away.</p><div className="social-row"><span>in</span><span>◎</span><span>𝕏</span></div></div></div><div className="page-container footer-bottom"><span>© 2025 Crumbly Foods Pvt. Ltd.</span><span>Made for good food people.</span></div></footer> }

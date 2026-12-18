import { useEffect, useMemo, useState } from 'react'
import { ArrowDownUp, ArrowRight, ChevronDown, Mic, Search, SlidersHorizontal, Sparkles, X } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import RestaurantCard from '../components/RestaurantCard'
import DiscoveryDishGrid from '../components/DiscoveryDishGrid'
import LargeOrdersSheet from '../components/LargeOrdersSheet'
import { useStore } from '../context/StoreContext'
import useVoiceInput, { looksLikeCampusCommand } from '../hooks/useVoiceInput'

const DISCOVERY_FILTERS = ['All', '₹99 Store', 'Large Orders', 'New', 'Offers']
const FILTER_TO_DISCOVERY = { All: 'all', '₹99 Store': '99', 'Large Orders': 'large', New: 'new', Offers: 'offers' }

function filterFromQuery(value) {
  if (value === '99') return '₹99 Store'
  if (value === 'large') return 'Large Orders'
  if (value === 'new') return 'New'
  if (value === 'offers') return 'Offers'
  return 'All'
}

export default function Restaurants() {
  const { restaurants, location, notify } = useStore()
  const [searchParams, setSearchParams] = useSearchParams()
  const [filter, setFilter] = useState(() => filterFromQuery(searchParams.get('discovery')))
  const [query, setQuery] = useState('')
  const [campusVoiceQuery, setCampusVoiceQuery] = useState('')
  const [sort, setSort] = useState('Relevance')
  const [showFilters, setShowFilters] = useState(false)
  const [largeOrdersOpen, setLargeOrdersOpen] = useState(false)
  const { speechSupported, isListening, toggleListening, error } = useVoiceInput({
    onTranscript: (transcript) => {
      setQuery(transcript)
      setCampusVoiceQuery(looksLikeCampusCommand(transcript) ? transcript : '')
    }
  })

  useEffect(() => {
    if (error === 'not-allowed') notify('Microphone access denied — allow mic in browser settings or type instead', 'error')
  }, [error])

  const askCampusAi = () => {
    if (campusVoiceQuery) window.dispatchEvent(new CustomEvent('crumbly:open-agent', { detail: { message: campusVoiceQuery } }))
  }

  useEffect(() => {
    const nextFilter = filterFromQuery(searchParams.get('discovery'))
    if (searchParams.get('discovery') && nextFilter !== filter) setFilter(nextFilter)
  }, [searchParams, filter])

  const visible = useMemo(() => {
    let list = [...restaurants]
    const needle = query.trim().toLowerCase()
    if (needle) list = list.filter((restaurant) => `${restaurant.name} ${restaurant.cuisines || ''} ${(restaurant.menu || []).map((food) => food.name).join(' ')}`.toLowerCase().includes(needle))
    if (filter === '₹99 Store') list = list.map((restaurant) => ({ ...restaurant, menu: (restaurant.menu || []).filter((food) => Number(food.price) <= 99) })).filter((restaurant) => restaurant.menu.length)
    if (filter === 'New') list = list.filter((restaurant) => restaurant.isNew === true)
    if (filter === 'Offers') list = list.filter((restaurant) => restaurant.hasOffer === true || Boolean(restaurant.offer || restaurant.offerTag))
    if (sort === 'Rating' || filter === 'All' || filter === 'New' || filter === 'Offers') list.sort((a, b) => (b.rating - a.rating) || ((b.reviews || 0) - (a.reviews || 0)))
    if (sort === 'Delivery time') list.sort((a, b) => a.deliveryTime - b.deliveryTime)
    if (sort === 'Cost: low to high') list.sort((a, b) => a.priceForTwo - b.priceForTwo)
    return list
  }, [restaurants, filter, sort, query])

  const selectFilter = (nextFilter) => {
    setFilter(nextFilter)
    if (nextFilter === 'Large Orders') {
      setLargeOrdersOpen(true)
      return
    }
    setSearchParams({ discovery: FILTER_TO_DISCOVERY[nextFilter] })
    setShowFilters(false)
  }

  const clearFilters = () => {
    setFilter('All')
    setSearchParams({ discovery: 'all' })
  }

  return <div className="page-container listing-page">
    <div className="breadcrumbs">Home <span>/</span> Restaurants in {location.split(',')[0]}</div>
    <div className="listing-title-row"><div><p className="eyebrow">The neighbourhood menu</p><h1>{filter === '₹99 Store' ? '₹99 Store' : filter === 'New' ? 'New on Swiggy' : filter === 'Offers' ? 'Restaurants with offers' : 'Restaurants'} in {location.split(',')[0]}</h1><p className="muted">{filter === '₹99 Store' ? 'Pocket-friendly dishes for solo student budgets.' : `${visible.length}+ places delivering now`}</p></div><button className="filter-mobile-button" onClick={() => setShowFilters(true)}><SlidersHorizontal size={17} /> Filters</button></div>
    <div className="listing-search-with-voice"><form className="listing-search-box" onSubmit={(event) => event.preventDefault()}><Search size={17} /><input value={query} onChange={(event) => { setQuery(event.target.value); setCampusVoiceQuery(looksLikeCampusCommand(event.target.value) ? event.target.value : '') }} placeholder="Search dishes or restaurants" aria-label="Search dishes or restaurants" />{speechSupported && <button type="button" className={`listing-search-mic ${isListening ? 'recording' : ''}`} onClick={toggleListening} aria-label="Search by voice" title="Speak to search food or ask Swiggy Drop AI">{isListening ? <span aria-hidden="true">●</span> : <Mic size={16} />}</button>}</form>{isListening && <small className="hero-voice-helper">Listening… try 'Biryani' or 'under 99'</small>}{campusVoiceQuery && <button type="button" className="campus-voice-shortcut" onClick={askCampusAi}>Ask Swiggy Drop AI <ArrowRight size={13} /></button>}</div>
    <div className="filter-row"><div className="filter-chips">{DISCOVERY_FILTERS.map((item) => <button className={filter === item ? 'filter-chip active' : 'filter-chip'} onClick={() => selectFilter(item)} key={item}>{item === 'New' && <Sparkles size={13} />}{item === 'Offers' && <span>％</span>}{item}</button>)}</div><label className="sort-select"><ArrowDownUp size={15} /><select value={sort} onChange={(event) => setSort(event.target.value)}><option>Relevance</option><option>Rating</option><option>Delivery time</option><option>Cost: low to high</option></select><ChevronDown size={15} /></label></div>
    {filter === 'Offers' && <div className="offers-discovery-banner"><strong>Offers for every craving</strong><span>Save with active restaurant deals, student exclusives and free-delivery thresholds.</span><b>Apply at checkout</b></div>}
    <div className="listing-count"><span>{filter === '₹99 Store' ? `${visible.reduce((count, restaurant) => count + restaurant.menu.length, 0)} dishes under ₹99` : `Showing ${visible.length} restaurants`}</span><span className="muted"><Sparkles size={14} /> Handpicked for you</span></div>
    {filter === 'Large Orders' ? <div className="large-order-page-teaser"><span className="eyebrow">Catering &amp; bulk dispatch</span><h2>Plan a 10–50+ person order</h2><p>Choose party trays, event slots and multi-rider dispatch without the roommate Group Order cap.</p><button className="button button-dark" onClick={() => setLargeOrdersOpen(true)}>Open Large Orders</button></div> : filter === '₹99 Store' ? <DiscoveryDishGrid restaurants={visible} /> : visible.length ? <div className="restaurant-grid restaurant-grid-large">{visible.map((restaurant) => <RestaurantCard restaurant={restaurant} key={restaurant.id} />)}</div> : <div className="empty-state"><span>🍽️</span><h3>Nothing matched those filters</h3><p>Try a different discovery tab and we’ll find something lovely.</p><button className="button button-dark" onClick={clearFilters}>Clear filters</button></div>}
    {showFilters && <div className="modal-backdrop" onClick={() => setShowFilters(false)}><div className="filter-modal" onClick={(event) => event.stopPropagation()}><div className="modal-heading"><h3>Discover restaurants</h3><button className="icon-button" onClick={() => setShowFilters(false)}><X size={18} /></button></div><p className="section-label">Discovery tabs</p>{DISCOVERY_FILTERS.map((item) => <button className={filter === item ? 'mobile-filter active' : 'mobile-filter'} onClick={() => selectFilter(item)} key={item}><span>{item}</span>{filter === item && <span>✓</span>}</button>)}<p className="section-label filter-sort-label">Sort by</p>{['Relevance', 'Rating', 'Delivery time', 'Cost: low to high'].map((item) => <button className={sort === item ? 'mobile-filter active' : 'mobile-filter'} onClick={() => { setSort(item); setShowFilters(false) }} key={item}><span>{item}</span>{sort === item && <span>✓</span>}</button>)}</div></div>}
    <LargeOrdersSheet open={largeOrdersOpen} onClose={() => setLargeOrdersOpen(false)} />
  </div>
}

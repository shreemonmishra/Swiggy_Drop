import { useEffect, useState } from 'react'
import { CalendarDays, CheckCircle2, Clock3, LoaderCircle, MapPin, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import { api } from '../services/api'

function formatSlot(slot) {
  const match = String(slot).match(/^(\\d{1,2}):(\\d{2})$/)
  if (!match) return slot
  const hour = Number(match[1])
  const suffix = hour >= 12 ? 'PM' : 'AM'
  const displayHour = hour % 12 || 12
  return `${displayHour}:${match[2]} ${suffix}`
}

export default function Dineout() {
  const [venues, setVenues] = useState([])
  const [selectedId, setSelectedId] = useState('')
  const [partySize, setPartySize] = useState(2)
  const [slot, setSlot] = useState('')
  const [loading, setLoading] = useState(true)
  const [booking, setBooking] = useState(false)
  const [error, setError] = useState('')
  const [confirmation, setConfirmation] = useState(null)

  useEffect(() => {
    let active = true
    api.getDineout().then((data) => {
      if (!active) return
      const nextVenues = data.venues || data.deals || []
      setVenues(nextVenues)
      setSelectedId(nextVenues[0]?.venueId || '')
      setSlot(nextVenues[0]?.availableSlots?.[0] || '')
    }).catch((requestError) => active && setError(requestError.message)).finally(() => active && setLoading(false))
    return () => { active = false }
  }, [])

  const selectedVenue = venues.find((venue) => venue.venueId === selectedId)
  const selectVenue = (venue) => {
    setSelectedId(venue.venueId)
    setSlot(venue.availableSlots?.[0] || '')
    setConfirmation(null)
  }
  const book = async (event) => {
    event.preventDefault()
    if (!selectedVenue || !slot) return
    setBooking(true)
    setError('')
    setConfirmation(null)
    try {
      const result = await api.bookDineout({ venueId: selectedVenue.venueId, partySize: Number(partySize), slot })
      setConfirmation(result.reservation)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBooking(false)
    }
  }

  return <div className="page-container listing-page catalog-page">
    <div className="breadcrumbs"><Link to="/">Home</Link><span>/</span>Dineout</div>
    <div className="catalog-sheet catalog-page-card">
      <div className="responsive-sheet-heading"><div><p className="eyebrow">Campus tables &amp; group deals</p><h1>Dineout Table Booking</h1><p className="catalog-page-subtitle">Choose a venue, pick a slot, and reserve a table. This demo confirms reservations without contacting a live venue.</p></div><CalendarDays className="catalog-page-icon" size={28} /></div>
      {loading && <div className="catalog-empty"><LoaderCircle className="spin" size={20} /> Finding campus venues…</div>}
      {!loading && error && !venues.length && <div className="catalog-empty">{error}</div>}
      {!loading && venues.length > 0 && <>
        <div className="dineout-venue-list">{venues.map((venue) => <article className={`dineout-venue ${selectedId === venue.venueId ? 'selected' : ''}`} key={venue.venueId}><button type="button" className="dineout-venue-select" onClick={() => selectVenue(venue)}><div className="dineout-venue-image"><img src={venue.imageUrl} alt={venue.name} loading="lazy" onError={(event) => { event.currentTarget.style.display = 'none' }} /><span className="dineout-image-fallback"><MapPin size={25} /></span><div className="dineout-image-overlay"><b>{venue.offer || venue.studentDeal || 'Student deal'}</b><span>{venue.cuisine || 'Campus dining'}</span></div></div><span className="dineout-venue-main"><strong>{venue.name}</strong><small><MapPin size={11} /> {venue.location}</small><span className="dineout-venue-meta"><b>★ {venue.rating || '4.2'}</b><span>₹{venue.avgCostForTwo || 800} for two</span><span><Clock3 size={11} /> {venue.availableSlots?.length || 0} slots</span></span></span></button><div className="dineout-slot-row" aria-label={`Available slots at ${venue.name}`}>{(venue.availableSlots || []).map((availableSlot) => <button type="button" className={selectedId === venue.venueId && slot === availableSlot ? 'active' : ''} key={availableSlot} onClick={() => { selectVenue(venue); setSlot(availableSlot) }}>{formatSlot(availableSlot)}</button>)}</div></article>)}</div>
        {selectedVenue && <form className="dineout-booking" onSubmit={book}><div className="dineout-booking-row"><label><span><Users size={12} /> Party size</span><select value={partySize} onChange={(event) => setPartySize(event.target.value)}>{[1, 2, 3, 4, 5, 6, 8, 10].map((size) => <option key={size} value={size}>{size} {size === 1 ? 'guest' : 'guests'}</option>)}</select></label><label><span><Clock3 size={12} /> Table slot</span><select value={slot} onChange={(event) => setSlot(event.target.value)}>{(selectedVenue.availableSlots || []).map((availableSlot) => <option key={availableSlot} value={availableSlot}>{formatSlot(availableSlot)}</option>)}</select></label></div><button className="button button-dark" type="submit" disabled={booking || !slot}>{booking ? <><LoaderCircle className="spin" size={15} /> Confirming…</> : 'Confirm simulated reservation'}</button></form>}
      </>}
      {error && venues.length > 0 && <p className="form-error">{error}</p>}
      {confirmation && <div className="dineout-confirmation"><CheckCircle2 size={18} /><div><strong>Table reserved for {confirmation.partySize}</strong><small>{confirmation.venueName} · {confirmation.slot} · Ref {confirmation.reservationId}</small></div></div>}
    </div>
  </div>
}

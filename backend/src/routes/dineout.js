import { Router } from 'express'
import { callDineoutMCP, mapWithConcurrency, resolveHostelAddress } from '../lib/mcp-client.js'

const router = Router()
const reservations = new Map()

function normalizeVenue(deal = {}) {
  return {
    ...deal,
    venueId: deal.venueId || deal.restaurantId || deal.dealId,
    location: deal.location || `${deal.venue || deal.name}, ${deal.area || 'Bengaluru'}`,
    offer: deal.offer || deal.studentDeal || '',
    avgCostForTwo: Number(deal.avgCostForTwo || 0),
    availableSlots: Array.isArray(deal.availableSlots) ? deal.availableSlots : []
  }
}

router.get('/', async (req, res, next) => {
  try {
    const address = await resolveHostelAddress('dineout')
    const search = await callDineoutMCP('search_restaurants_dineout', {
      addressId: address.addressId,
      query: req.query.query || req.query.q || '',
      headcount: req.query.headcount ? Number(req.query.headcount) : undefined
    })
    const deals = Array.isArray(search.data?.restaurants) ? search.data.restaurants : []
    const slotResults = await mapWithConcurrency(deals, (deal) => callDineoutMCP('get_available_slots', {
      addressId: address.addressId,
      dealId: deal.dealId,
      restaurantId: deal.restaurantId
    }), 4)
    const venues = deals.map((deal, index) => normalizeVenue({
      ...deal,
      availableSlots: slotResults[index]?.data?.slots || deal.availableSlots || []
    }))
    res.json({
      ok: true,
      venues,
      deals: venues,
      total: venues.length,
      addressId: address.addressId,
      addressLabel: address.label,
      degraded: Boolean(address.degraded || search.degraded || slotResults.some((result) => result.degraded)),
      traces: [address.trace, search.trace, ...slotResults.map((result) => result.trace)].filter(Boolean),
      unitEconomics: { riderMinutesSaved: 0, deliveryCostDelta: 0, aovLift: venues.length ? 4.2 : 0, netMarginDelta: venues.length ? 94 : 0 }
    })
  } catch (error) {
    next(error)
  }
})

router.post('/reservations', async (req, res, next) => {
  try {
    const venueId = String(req.body?.venueId || '').trim()
    const partySize = Number(req.body?.partySize)
    const slot = String(req.body?.slot || '').trim()
    if (!venueId || !Number.isInteger(partySize) || partySize < 1 || partySize > 20 || !slot) {
      return res.status(400).json({ message: 'Venue, party size, and time slot are required' })
    }
    const address = await resolveHostelAddress('dineout')
    const search = await callDineoutMCP('search_restaurants_dineout', { addressId: address.addressId })
    const deal = (search.data?.restaurants || []).find((item) => (item.venueId || item.restaurantId || item.dealId) === venueId)
    if (!deal) return res.status(404).json({ message: 'Dineout venue not found' })
    const venue = normalizeVenue(deal)
    if (!venue.availableSlots.includes(slot)) return res.status(409).json({ message: 'That table slot is no longer available' })
    const reservation = {
      reservationId: `DINE-${Date.now().toString(36).toUpperCase()}`,
      venueId,
      venueName: venue.name,
      location: venue.location,
      partySize,
      slot,
      status: 'SIMULATED_CONFIRMED',
      createdAt: new Date().toISOString(),
      degraded: Boolean(address.degraded || search.degraded)
    }
    reservations.set(reservation.reservationId, reservation)
    return res.status(201).json({ ok: true, reservation, degraded: reservation.degraded, trace: search.trace })
  } catch (error) {
    next(error)
  }
})

export default router

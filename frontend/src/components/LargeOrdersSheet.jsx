import { useState } from 'react'
import { CalendarDays, CheckCircle2, ChevronRight, LoaderCircle, Users } from 'lucide-react'
import ResponsiveSheet from './ui/ResponsiveSheet'

const BULK_TRAYS = [
  { id: 'biryani', name: '10× Dum Biryani Handi Pack', detail: 'Biryani, raita, salan and disposable serving bowls', perHead: 179, saving: '10% OFF' },
  { id: 'pizza', name: '6× Large Pizza Party Box', detail: 'Mixed veg and chicken pizzas with garlic bread', perHead: 219, saving: '15% OFF' },
  { id: 'rolls', name: '20× Assorted Rolls Platter', detail: 'Aloo, paneer and chicken rolls with dips', perHead: 129, saving: '12% OFF' },
  { id: 'sweet', name: 'Sweet Truth Cake + Brownies Combo', detail: 'Celebration cake with 20 assorted brownies', perHead: 149, saving: '20% OFF' }
]

const PARTY_SIZES = [10, 15, 25, 50]

export default function LargeOrdersSheet({ open, onClose }) {
  const [partySize, setPartySize] = useState(10)
  const [eventSlot, setEventSlot] = useState('Tomorrow · 1:00 PM')
  const [selectedTray, setSelectedTray] = useState(BULK_TRAYS[0].id)
  const [submitted, setSubmitted] = useState(false)
  const tray = BULK_TRAYS.find((item) => item.id === selectedTray) || BULK_TRAYS[0]
  const total = partySize * tray.perHead
  const requestSlot = (event) => {
    event.preventDefault()
    setSubmitted(true)
  }
  return <ResponsiveSheet isOpen={open} onClose={() => { setSubmitted(false); onClose() }} eyebrow="Catering & bulk dispatch" title="Large Orders" wide>
    <div className="large-order-intro"><div className="large-order-icon"><Users size={23} /></div><div><strong>Built for 10–50+ people</strong><p>For hostel fests, club meetings, birthdays and project demos — not a roommate split.</p></div></div>
    <div className="large-order-difference"><strong>Large Orders ≠ Group Orders</strong><span>Group Orders split one ₹1,000 meal among 2–6 roommates. Large Orders use bulk trays, tiered savings and multi-rider dispatch with no single-cart cap.</span></div>
    <form className="large-order-form" onSubmit={requestSlot}><label><span>Party size</span><div className="large-order-party-grid">{PARTY_SIZES.map((size) => <button type="button" key={size} className={partySize === size ? 'active' : ''} onClick={() => setPartySize(size)}>{size === 50 ? '50+' : size}<small>people</small></button>)}</div></label><label><span>Bulk tray or bucket</span><div className="bulk-tray-list">{BULK_TRAYS.map((item) => <button type="button" key={item.id} className={selectedTray === item.id ? 'active' : ''} onClick={() => setSelectedTray(item.id)}><span><strong>{item.name}</strong><small>{item.detail}</small><em>{item.saving} · ₹{item.perHead}/head</em></span><ChevronRight size={16} /></button>)}</div></label><div className="large-order-form-row"><label><span>Event slot</span><select value={eventSlot} onChange={(event) => setEventSlot(event.target.value)}><option>Tomorrow · 1:00 PM</option><option>Tomorrow · 7:00 PM</option><option>This Weekend · 1:00 PM</option><option>Club Event · Schedule later</option></select></label><div className="large-order-total"><small>Estimated total</small><strong>₹{total.toLocaleString('en-IN')}</strong><span>₹{tray.perHead}/head</span></div></div><p className="large-order-note"><CalendarDays size={14} /> Batched across multi-rider dispatch — no ₹1,000 single-cart cap.</p><button type="submit" className="button button-dark full-width">{submitted ? <><CheckCircle2 size={16} /> Slot requested</> : 'Request Bulk Order Slot'}</button></form>{submitted && <div className="large-order-receipt"><CheckCircle2 size={18} /><div><strong>Bulk slot request received</strong><small>{partySize === 50 ? '50+' : partySize} people · {tray.name} · {eventSlot}</small><small>Our catering desk will confirm dispatch capacity before payment.</small></div></div>}
  </ResponsiveSheet>
}

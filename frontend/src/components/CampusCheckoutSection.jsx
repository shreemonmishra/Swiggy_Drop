import { Clock3, MapPin, ShieldCheck, Users } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useStore } from '../context/StoreContext'

function countdown(milliseconds) {
  const seconds = Math.max(0, Math.ceil(Number(milliseconds || 0) / 1000))
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}

export default function CampusCheckoutSection() {
  const { campusAddress, flexDrop, hasOpenPool, joinFlexDropPool, total, groupPlan } = useStore()
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer) }, [])
  if (!campusAddress && !flexDrop) return null
  const join = () => joinFlexDropPool(1).catch(() => {})
  const headcount = Number(groupPlan?.constraints?.headcount || 0)
  const perPerson = headcount > 0 ? Math.ceil(total / headcount) : 0
  const remaining = flexDrop?.loadedAt ? Math.max(0, Number(flexDrop.poolRemainingMs || 0) - (now - flexDrop.loadedAt)) : Number(flexDrop?.poolRemainingMs || 0)
  return <div className="campus-checkout-card"><div className="campus-checkout-copy"><span className="eyebrow"><MapPin size={14} /> Hostel delivery</span><strong>{campusAddress?.label || 'Hostel Block B Main Gate'}</strong>{hasOpenPool ? <><p><Users size={14} /> {flexDrop?.participantsCount || 0}/{flexDrop?.targetCapacity || 6} participants · pool closes in <b className="tabular-nums">{countdown(remaining)}</b></p><p className="green-text"><ShieldCheck size={14} /> Student runner relay · ₹0 delivery</p></> : <p><ShieldCheck size={14} /> No open pool · order routes to Main Gate security custody</p>}{headcount > 0 && <p className="campus-split"><span>Per-person UPI split</span><strong>₹{perPerson} × {headcount}</strong></p>}</div>{hasOpenPool ? <button className="button button-outline" onClick={join}><Clock3 size={15} /> Add to pool · ₹0</button> : <span className="campus-custody-pill">Guard custody · OTP</span>}</div>
}

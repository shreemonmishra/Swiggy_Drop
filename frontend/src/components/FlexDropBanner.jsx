import { useState } from 'react'
import { Clock3, PackageCheck, Users } from 'lucide-react'
import { useStore } from '../context/StoreContext'
import OpsTelemetryPanel from './OpsTelemetryPanel'

export default function FlexDropBanner() {
  const { flexDrop, joinFlexDropPool } = useStore()
  const [joining, setJoining] = useState(false)
  const join = async () => { setJoining(true); try { await joinFlexDropPool(1) } catch {} finally { setJoining(false) } }
  if (!flexDrop) return null
  const end = new Date(flexDrop.slotEnd).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  return <section className="page-container campus-banner"><div><span className="eyebrow"><PackageCheck size={14} /> Hostel gate batching</span><h2>FlexDrop together. Pay ₹0 delivery.</h2><p><Clock3 size={15} /> Next gate dispatch closes at {end}. {flexDrop.totalPeople} people are in this batch.</p></div><button className="button button-dark" onClick={join} disabled={joining}><Users size={16} /> {joining ? 'Joining…' : 'Join this batch'}</button><OpsTelemetryPanel compact /></section>
}

import { useState } from 'react'
import { Clock3, PackageCheck, ShieldCheck, Users } from 'lucide-react'
import { useStore } from '../context/StoreContext'
import OpsTelemetryPanel from './OpsTelemetryPanel'

function formatCountdown(milliseconds) {
  const seconds = Math.max(0, Math.ceil(Number(milliseconds || 0) / 1000))
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}

export default function FlexDropSheet() {
  const { flexDrop, hasOpenPool, joinFlexDropPool } = useStore()
  const [joining, setJoining] = useState(false)
  const join = async () => { setJoining(true); try { await joinFlexDropPool(1) } catch {} finally { setJoining(false) } }
  return <div className="campus-sheet-feature flexdrop-sheet-feature"><div className="campus-sheet-icon"><PackageCheck size={24} /></div><h3>{hasOpenPool ? 'Hostel Pool is open' : 'Security Guard Custody fallback'}</h3>{hasOpenPool ? <><p>Join the live 15-minute hostel pool for ₹0 delivery. A verified student runner can carry sealed neighbor bags from the gate to room doors.</p><div className="flexdrop-stats"><span><strong>{flexDrop?.participantsCount || 0}/{flexDrop?.targetCapacity || 6}</strong><small>participants</small></span><span><strong>₹0</strong><small>delivery fee</small></span><span><strong>{formatCountdown(flexDrop?.poolRemainingMs)}</strong><small>pool time left</small></span></div><button className="button button-dark full-width" onClick={join} disabled={joining}><Users size={16} /> {joining ? 'Joining pool…' : 'Join hostel pool'}</button></> : <><p>No 15-minute pool is open. New orders are sealed and placed with {flexDrop?.guardName || 'the Main Gate security guard'} for OTP collection.</p><div className="flexdrop-stats"><span><strong>Main Gate #2</strong><small>security cabin</small></span><span><strong>OTP</strong><small>collection protected</small></span><span><strong>₹35</strong><small>custody route</small></span></div><div className="sheet-note"><ShieldCheck size={13} /> Your order card will show the rack slot and collection OTP.</div></>}<p className="sheet-note"><Clock3 size={13} /> Delivery is routed using the resolved hostel address.</p><OpsTelemetryPanel compact /></div>
}

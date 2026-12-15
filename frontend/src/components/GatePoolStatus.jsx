import { Clock3, MapPin, ShieldCheck, Users } from 'lucide-react'

function formatCountdown(milliseconds) {
  const seconds = Math.max(0, Math.ceil(Number(milliseconds || 0) / 1000))
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}

export function getLivePoolStatus(pool, now = Date.now()) {
  if (!pool) return 'UNKNOWN'
  const remaining = Number(pool.poolRemainingMs ?? Math.max(0, Number(pool.poolClosesAt || pool.closesAt || 0) - now))
  if (pool.hasOpenPool === false || remaining <= 0) return 'CLOSED'
  if (pool.status === 'FULL') return 'FULL'
  return 'OPEN'
}

export default function GatePoolStatus({ order, linkedPool, poolState = linkedPool, now = Date.now(), onViewPool }) {
  if (!poolState && order?.custodyType !== 'SECURITY_GUARD') return null
  const remaining = Number(poolState?.poolRemainingMs ?? Math.max(0, Number(poolState?.poolClosesAt || poolState?.closesAt || 0) - now))
  const poolStatus = getLivePoolStatus(poolState, now)
  const custody = order?.custodyType === 'SECURITY_GUARD' || order?.deliveryMode === 'SECURITY_GUARD' || Boolean(order?.securityCustody)
  const custodyData = order?.securityCustody || order || {}
  return <div className={`gate-pool-status ${custody ? 'custody' : poolStatus.toLowerCase()}`}>
    <div className="gate-pool-heading">
      <div className="gate-pool-title"><MapPin size={14} /><strong>{custody ? custodyData.gateName || poolState?.gateName || 'Main Gate #2 Security Cabin' : poolState?.gateName || poolState?.gateLabel || 'Hostel gate'}</strong></div>
      <span className={`gate-state-pill ${custody ? 'custody' : poolStatus.toLowerCase()}`}><span />{custody ? 'Guard custody' : poolStatus === 'OPEN' ? 'Pool open' : poolStatus === 'FULL' ? 'Pool full' : 'Pool closed'}</span>
    </div>
    <div className="gate-pool-grid">
      {!custody && <div className="gate-pool-metric"><small>Pool countdown</small><strong className="tabular-nums">{formatCountdown(remaining)}</strong><span><Users size={11} /> {poolState?.participantsCount || 0}/{poolState?.targetCapacity || poolState?.capacity || 6} participants</span></div>}
      <div className="gate-pool-metric"><small>{custody ? 'Security guard' : 'Delivery mode'}</small><strong>{custody ? custodyData.guardName || poolState?.guardName || 'Gate duty guard' : 'Student runner relay'}</strong><span>{custody ? custodyData.rackSlot || 'Main Gate #2 • Rack B-2' : '₹0 pooled delivery'}</span></div>
      {custody && <div className="gate-pool-metric"><small><ShieldCheck size={11} /> Collection point</small><strong>{custodyData.rackSlot || 'Main Gate #2 • Rack B-2'}</strong><span>Show the 4-digit OTP at collection</span></div>}
    </div>
    {!custody && <div className="gate-pool-footer"><span className={poolStatus === 'OPEN' ? 'pool-open-copy' : 'pool-closed-copy'}><Clock3 size={12} />{poolStatus === 'OPEN' ? 'Add more while the 15-minute pool is open' : 'New items route to guard custody'}</span>{onViewPool && <button className="small-button" onClick={onViewPool}><Users size={12} /> View pool</button>}</div>}
  </div>
}

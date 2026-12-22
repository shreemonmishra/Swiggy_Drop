import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, Clock3, Coins, DoorOpen, LockKeyhole, QrCode, Users, Briefcase } from 'lucide-react'
import { useStore } from '../context/StoreContext'
import { api } from '../services/api'
import { DEMO_HINTS_ENABLED } from '../config/demoMode'

export default function PoolHub() {
  const [searchParams, setSearchParams] = useSearchParams()
  const routeState = useLocation().state
  const navigate = useNavigate()
  const { availablePools, selectedPoolOption, orders, swiggyCashBalance, claimPoolAsPicker, notify } = useStore()

  const initialRole = searchParams.get('role') || routeState?.role || 'picker'
  const [role, setRole] = useState(initialRole === 'workspace' ? 'workspace' : 'picker')
  const [otpInputs, setOtpInputs] = useState({})

  useEffect(() => {
    const paramRole = searchParams.get('role')
    if (paramRole === 'picker' || paramRole === 'workspace') {
      setRole(paramRole)
    }
  }, [searchParams])

  const switchRole = (nextRole) => {
    setRole(nextRole)
    setSearchParams({ role: nextRole })
  }

  const activeOrder = orders[0] || {
    id: 'CB-POOL-8821',
    status: 'On the way',
    eta: 5,
    flexDropPool: { poolId: selectedPoolOption?.poolId || 'POOL-GATE2-B', hostelBlock: selectedPoolOption?.label || 'Main Gate #2 · Hostel Block B' }
  }

  const handleDeliverAndVerify = async (pool) => {
    const entered = (otpInputs[pool.poolId] || '').trim()
    if (entered !== '4829') {
      notify('Enter Rider Handover OTP 4829 to mark pool Delivered.', 'error')
      return
    }
    try {
      await api.riderHandover(activeOrder.id, { otp: entered })
    } catch {
      // local fallback for the offline demo shell
    }
    notify('Pool marked Delivered! Opening Mate Verification...')
    navigate(`/orders/${activeOrder.id}/pool-handoff`, {
      state: { order: { ...activeOrder, status: 'Delivered', riderHandoverVerified: true }, fromPoolHub: true }
    })
  }

  const workspaceQrToken = `SWIGGY-POOL-${activeOrder.id}-DESK-7319`

  return (
    <div className="page-container pool-hub-page">
      <Link className="back-link" to="/orders"><ArrowLeft size={16} /> Back to orders</Link>

      <div className="pool-handoff-header">
        <div>
          <span className="eyebrow"><Users size={14} /> Dual-Role Pool Hub</span>
          <h1>{role === 'picker' ? 'At the Door · Picker View' : 'Workspace Delivery View'}</h1>
          <p className="muted">
            {role === 'picker'
              ? 'Claim pooled packages at the door/gate, confirm rider handover, and earn ₹25 Swiggy Cash.'
              : 'Track your pooled order to your workspace/desk with your unique QR & OTP ready.'}
          </p>
        </div>
        <div className="pool-wallet-chip">
          <Coins size={15} />
          <span>Swiggy Cash: <strong className="tabular-nums">₹{swiggyCashBalance}</strong></span>
        </div>
      </div>

      {/* Role Switcher */}
      <div className="pool-role-switcher" role="tablist" aria-label="Pool Hub Role Switcher">
        <button
          type="button"
          role="tab"
          aria-selected={role === 'picker'}
          className={role === 'picker' ? 'active' : ''}
          onClick={() => switchRole('picker')}
        >
          <DoorOpen size={16} /> At the Door (Picker View)
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={role === 'workspace'}
          className={role === 'workspace' ? 'active' : ''}
          onClick={() => switchRole('workspace')}
        >
          <Briefcase size={16} /> Workspace Delivery View
        </button>
      </div>

      {role === 'picker' ? (
        <div className="pool-hub-grid">
          {availablePools.map((pool) => {
            const claimed = pool.status === 'PICKER_CLAIMED' || Boolean(pool.pickerName)
            return (
              <section className={`pool-handoff-card ${claimed ? 'verified' : ''}`} key={pool.poolId}>
                <div className="pool-stage-head">
                  <div>
                    <span className="pool-stage-badge">{pool.slotsFilled}/{pool.targetCapacity} ORDERS POOLED</span>
                    <h2>{pool.label}</h2>
                    <p className="muted">
                      Pool ID: {pool.poolId} · <Clock3 size={12} /> Arriving in {pool.etaMins} mins · Reward: <strong>+₹25 Swiggy Cash</strong>
                    </p>
                  </div>
                  {claimed && <span className="pool-done-pill"><CheckCircle2 size={14} /> Picker: {pool.pickerName}</span>}
                </div>

                {!claimed ? (
                  <button
                    type="button"
                    className="button button-dark"
                    onClick={() => claimPoolAsPicker(pool.poolId)}
                  >
                    <DoorOpen size={15} /> Claim Door Pickup (+₹25 Swiggy Cash)
                  </button>
                ) : (
                  <div className="pool-otp-form">
                    <input
                      value={otpInputs[pool.poolId] || ''}
                      onChange={(e) => setOtpInputs((prev) => ({ ...prev, [pool.poolId]: e.target.value }))}
                      placeholder={DEMO_HINTS_ENABLED ? 'Local demo OTP (4829)' : 'Enter 4-digit Rider Handover OTP'}
                      maxLength={4}
                    />
                    <button
                      type="button"
                      className="button button-dark"
                      onClick={() => handleDeliverAndVerify(pool)}
                    >
                      <LockKeyhole size={15} /> Mark Delivered &amp; Verify Mates
                    </button>
                  </div>
                )}
              </section>
            )
          })}
        </div>
      ) : (
        <section className="pool-handoff-card">
          <div className="pool-stage-head">
            <div>
              <span className="pool-stage-badge">WORKSPACE DELIVERY</span>
              <h2>Order #{activeOrder.id} · {selectedPoolOption?.label || activeOrder.flexDropPool?.hostelBlock || 'Main Gate #2 · Hostel Block B'}</h2>
              <p className="muted">
                IST Status: <strong>{activeOrder.status}</strong> · Arriving in {activeOrder.eta ?? 5} mins · Assigned Picker:{' '}
                <strong>{availablePools.find((p) => p.poolId === (selectedPoolOption?.poolId || 'POOL-GATE2-B'))?.pickerName || 'Assigning at Door'}</strong>
              </p>
            </div>
            {DEMO_HINTS_ENABLED && <span className="pool-otp-hint">Local demo OTP: 7319</span>}
          </div>

          <div className="pool-qr-row">
            <div className="pool-qr-meta">
              <span><QrCode size={14} /> Your Unique Handoff QR Token (Show to Picker)</span>
              <code>{workspaceQrToken}</code>
            </div>
          </div>

          <div className="pool-otp-form">
            <Link to={`/orders/${activeOrder.id}`} className="button button-outline">View Live IST Tracking</Link>
            <Link to={`/orders/${activeOrder.id}/pool-handoff`} className="button button-dark">Open Mate Verification</Link>
          </div>
        </section>
      )}
    </div>
  )
}

import { useMemo, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, Coins, LockKeyhole, QrCode, ShieldCheck, Sparkles, Users } from 'lucide-react'
import { useStore } from '../context/StoreContext'
import { api } from '../services/api'
import { DEMO_HINTS_ENABLED } from '../config/demoMode'

const MASTER_OTP = '4829'

function MiniQrMatrix({ token }) {
  const cells = useMemo(() => {
    const out = []
    let seed = 0
    for (let i = 0; i < token.length; i += 1) seed = (seed * 31 + token.charCodeAt(i)) % 997
    for (let r = 0; r < 7; r += 1) {
      for (let c = 0; c < 7; c += 1) {
        const isCorner = (r < 2 && c < 2) || (r < 2 && c > 4) || (r > 4 && c < 2)
        const bit = isCorner || ((seed + r * 7 + c * 13) % 3 !== 0)
        out.push({ key: `${r}-${c}`, on: bit })
      }
    }
    return out
  }, [token])

  return (
    <div className="pool-qr-box" aria-label={`QR Code for ${token}`}>
      <div className="pool-qr-grid">
        {cells.map((cell) => (
          <span key={cell.key} className={cell.on ? 'on' : ''} />
        ))}
      </div>
    </div>
  )
}

export default function PoolOrderHandoff() {
  const { id } = useParams()
  const routeState = useLocation().state
  const { orders, notify, swiggyCashBalance, claimPoolReward } = useStore()

  const order = routeState?.order || orders.find((o) => o.id === id) || orders[0]
  const isPoolOrder = order?.deliveryMode !== 'SECURITY_GUARD' && order?.flexDropPool?.isPooled !== false

  const poolMates = useMemo(() => {
    const seeded = order?.flexDropPool?.poolMates
    if (Array.isArray(seeded) && seeded.length >= 2) {
      return seeded.map((m, idx) => ({
        ...m,
        qrToken: m.qrToken || `SWIGGY-POOL-${m.orderId || id}-MATE${idx + 2}-${m.otp}`
      }))
    }
    return [
      {
        id: 'mate-2',
        orderId: `ORD-POOL-${(id || '882').slice(-4)}-2`,
        name: 'Aarav Sharma',
        room: 'Room 204, Hostel Block B',
        itemsSummary: '1 × Chicken Biryani Bowl',
        otp: '7319',
        qrToken: `SWIGGY-POOL-${id || 'ORD'}-MATE2-7319`
      },
      {
        id: 'mate-3',
        orderId: `ORD-POOL-${(id || '882').slice(-4)}-3`,
        name: 'Riya Patel',
        room: 'Room 208, Hostel Block B',
        itemsSummary: '1 × Paneer Tikka Wrap',
        otp: '9142',
        qrToken: `SWIGGY-POOL-${id || 'ORD'}-MATE3-9142`
      }
    ]
  }, [id, order])

  const [masterOtpInput, setMasterOtpInput] = useState('')
  const [stage1Verified, setStage1Verified] = useState(Boolean(order?.riderHandoverVerified))
  const [mateInputs, setMateInputs] = useState({ 'mate-2': '', 'mate-3': '' })
  const [mateVerified, setMateVerified] = useState({ 'mate-2': false, 'mate-3': false })
  const [rewardState, setRewardState] = useState({ claimed: false, amount: 25, token: 'SWIGGY-CASH-25', loading: false })
  const [singleOtp, setSingleOtp] = useState('')
  const [singleVerified, setSingleVerified] = useState(false)

  const verifyStage1 = (event) => {
    event.preventDefault()
    if (masterOtpInput.trim() !== MASTER_OTP) {
      notify(`Invalid Master OTP. Use ${MASTER_OTP} for this pool handover.`, 'error')
      return
    }
    setStage1Verified(true)
    notify('Stage 1 verified: 3-order pool package received from rider!')
  }

  const verifyMate = async (mate) => {
    const entered = (mateInputs[mate.id] || '').trim()
    if (entered !== mate.otp && entered !== mate.qrToken) {
      notify(`Enter ${mate.name}'s 4-digit OTP (${mate.otp}) or paste QR token.`, 'error')
      return
    }
    const nextVerified = { ...mateVerified, [mate.id]: true }
    setMateVerified(nextVerified)
    notify(`Verified Order ${mate.orderId} for ${mate.name}!`)

    if (nextVerified['mate-2'] && nextVerified['mate-3'] && !rewardState.claimed) {
      setRewardState((prev) => ({ ...prev, loading: true }))
      try {
        const data = await api.completePoolHandoff(id || order?.id || 'pool', {
          masterOtp: MASTER_OTP,
          verifiedMates: poolMates.map((m) => ({ orderId: m.orderId, recipientPin: m.otp }))
        })
        if (!data?.ok) {
          setRewardState((prev) => ({ ...prev, loading: false, claimed: false }))
          notify(data?.message || 'Unable to verify pool handoff right now.', 'error')
          return
        }
        const amt = data.rewardAmount || 25
        if (!data.alreadyRewarded) {
          claimPoolReward(amt)
        }
        setRewardState({
          claimed: true,
          amount: amt,
          token: data.rewardToken || 'SWIGGY-CASH-25',
          loading: false
        })
        notify(
          data.alreadyRewarded
            ? 'Pool handoff already verified — reward was previously credited.'
            : `Order Verified! +₹${amt} Swiggy Cash token credited to your wallet.`
        )
      } catch (error) {
        setRewardState((prev) => ({ ...prev, loading: false, claimed: false }))
        notify(error?.message || 'Unable to verify pool handoff right now.', 'error')
      }
    }
  }

  if (!isPoolOrder) {
    return (
      <div className="page-container pool-handoff-page">
        <Link className="back-link" to={`/orders/${id}`}><ArrowLeft size={16} /> Back to tracking</Link>
        <div className="pool-handoff-card">
          <span className="eyebrow"><ShieldCheck size={14} /> Standard Delivery Confirmation</span>
          <h1>Confirm Order #{id}</h1>
          <p className="muted">Enter the 4-digit delivery OTP{DEMO_HINTS_ENABLED ? ` (Local demo OTP: ${MASTER_OTP})` : ''} shared by your rider Arjun.</p>
          {singleVerified ? (
            <div className="pool-reward-banner">
              <CheckCircle2 size={22} />
              <div>
                <strong>Order Delivered &amp; Confirmed</strong>
                <small>Thank you for ordering with Crumbly!</small>
              </div>
            </div>
          ) : (
            <form
              className="pool-otp-form"
              onSubmit={(e) => {
                e.preventDefault()
                if (singleOtp.trim() !== MASTER_OTP) {
                  notify(`Invalid OTP. Use ${MASTER_OTP}.`, 'error')
                  return
                }
                setSingleVerified(true)
                notify('Delivery confirmed!')
              }}
            >
              <input
                value={singleOtp}
                onChange={(e) => setSingleOtp(e.target.value)}
                placeholder={DEMO_HINTS_ENABLED ? `Enter 4-digit OTP (Local demo OTP: ${MASTER_OTP})` : 'Enter 4-digit delivery OTP'}
                maxLength={4}
              />
              <button type="submit" className="button button-dark">Confirm Delivery</button>
            </form>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="page-container pool-handoff-page">
      <Link className="back-link" to={`/orders/${id}`}><ArrowLeft size={16} /> Back to tracking</Link>

      <div className="pool-handoff-header">
        <div>
          <span className="eyebrow"><Users size={14} /> 3-Order Hostel Pool Handoff</span>
          <h1>Pool Mate Handoff &amp; Verification</h1>
          <p className="muted">
            Primary Picker Order #{id} · Verify both pool mates by Order ID to unlock +₹25 Swiggy Cash.
          </p>
        </div>
        <div className="pool-wallet-chip">
          <Coins size={15} />
          <span>Swiggy Cash: <strong className="tabular-nums">₹{swiggyCashBalance}</strong></span>
        </div>
      </div>

      {/* Stage 1: Primary Package Receiver (Single Master OTP) */}
      <section className={`pool-handoff-card ${stage1Verified ? 'verified' : ''}`}>
        <div className="pool-stage-head">
          <span className="pool-stage-badge">STAGE 1</span>
          <div>
            <h2>Primary Picker · Rider Handover OTP</h2>
            <p className="muted">Confirm curbside/gate handover of all 3 pool orders from rider Arjun using one Master OTP.</p>
          </div>
          {stage1Verified && <span className="pool-done-pill"><CheckCircle2 size={14} /> Delivered</span>}
        </div>

        {!stage1Verified ? (
          <form className="pool-otp-form" onSubmit={verifyStage1}>
            <input
              value={masterOtpInput}
              onChange={(e) => setMasterOtpInput(e.target.value)}
              placeholder={DEMO_HINTS_ENABLED ? `Enter Master OTP (Local demo OTP: ${MASTER_OTP})` : 'Enter 4-digit Master OTP'}
              maxLength={4}
            />
            <button type="submit" className="button button-dark">
              <LockKeyhole size={15} /> Verify Master OTP
            </button>
          </form>
        ) : (
          <p className="pool-stage-note">Rider handover OTP ({MASTER_OTP}) confirmed. Deliver the remaining 2 orders below.</p>
        )}
      </section>

      {/* Stage 2: Peer-to-Peer Handoff to Other 2 Pool Mates */}
      <section className={`pool-handoff-card ${!stage1Verified ? 'locked' : ''}`}>
        <div className="pool-stage-head">
          <span className="pool-stage-badge">STAGE 2</span>
          <div>
            <h2>Pool Mates Verification · By Order ID, QR Code or OTP</h2>
            <p className="muted">Verify each mate independently using their Order ID&apos;s unique QR token or 4-digit OTP.</p>
          </div>
        </div>

        <div className="pool-mates-grid">
          {poolMates.map((mate) => {
            const done = mateVerified[mate.id]
            return (
              <div className={`pool-mate-card ${done ? 'verified' : ''}`} key={mate.id}>
                <div className="pool-mate-top">
                  <div>
                    <span className="pool-order-id-pill">Order ID: {mate.orderId}</span>
                    <strong>{mate.name}</strong>
                    <small>{mate.room} · {mate.itemsSummary}</small>
                  </div>
                  {done ? (
                    <span className="pool-done-pill"><CheckCircle2 size={13} /> Verified</span>
                  ) : (
                    <span className="pool-otp-hint">{DEMO_HINTS_ENABLED ? `Pending · Local demo OTP ${mate.otp}` : 'Pending verification'}</span>
                  )}
                </div>

                <div className="pool-qr-row">
                  <MiniQrMatrix token={mate.qrToken} />
                  <div className="pool-qr-meta">
                    <span><QrCode size={13} /> Unique QR Token</span>
                    <code>{mate.qrToken}</code>
                  </div>
                </div>

                {!done && (
                  <div className="pool-otp-form">
                    <input
                      disabled={!stage1Verified}
                      value={mateInputs[mate.id]}
                      onChange={(e) => setMateInputs((prev) => ({ ...prev, [mate.id]: e.target.value }))}
                      placeholder={DEMO_HINTS_ENABLED ? `Local demo OTP (${mate.otp}) or paste QR token` : 'Enter 4-digit OTP or paste QR token'}
                    />
                    <button
                      type="button"
                      disabled={!stage1Verified}
                      className="button button-outline"
                      onClick={() => verifyMate(mate)}
                    >
                      Verify Mate
                    </button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </section>

      {/* Stage 3: Final Verification & ₹25 Swiggy Cash Token Reward */}
      {rewardState.claimed && (
        <section className="pool-reward-banner">
          <div className="pool-reward-icon"><Coins size={26} /></div>
          <div className="pool-reward-copy">
            <span className="pool-stage-badge"><Sparkles size={11} /> ORDER VERIFIED · REWARD CREDITED</span>
            <h2>+₹{rewardState.amount} Swiggy Cash Token Credited!</h2>
            <p>
              All 3 pool orders verified. Token <strong>{rewardState.token}</strong> has been added to your
              Swiggy Cash balance (<strong>₹{swiggyCashBalance}</strong>).
            </p>
          </div>
          <Link to="/orders" className="button button-dark">Done</Link>
        </section>
      )}
    </div>
  )
}

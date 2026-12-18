import { AlertTriangle, CheckCircle2, LockKeyhole, ShieldCheck, Users } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { api } from '../services/api'
import { useOpsTelemetry } from '../context/OpsTelemetryContext'
import OpsTelemetryPanel from './OpsTelemetryPanel'
import ResponsiveSheet from './ui/ResponsiveSheet'
import OtpPinInput from './ui/OtpPinInput'
import GatePoolStatus from './GatePoolStatus'

const defaultRunner = { runnerId: 'demo-runner', collegeEmail: 'runner@college.edu', collegeEmailVerified: true, completedOrdersCount: 3 }

export default function HostelRelayDrawer({ open, onClose }) {
  const [data, setData] = useState(null)
  const [runner, setRunner] = useState(defaultRunner)
  const [selectedOrders, setSelectedOrders] = useState([])
  const [handoffOtp, setHandoffOtp] = useState('')
  const [sealPhotoConfirmed, setSealPhotoConfirmed] = useState(false)
  const [pin, setPin] = useState({})
  const [collectionPin, setCollectionPin] = useState({})
  const [error, setError] = useState('')
  const { recordTelemetry } = useOpsTelemetry()

  const load = async () => {
    try {
      const next = await api.getRelay()
      recordTelemetry(next)
      setData(next)
      setError('')
    } catch (nextError) { setError(nextError.message) }
  }
  useEffect(() => { if (open) load() }, [open])

  const dispatch = async (body) => {
    try {
      const next = await api.relayAction({ ...body, hasOpenPool: data?.hasOpenPool !== undefined ? data.hasOpenPool : true, runner })
      recordTelemetry(next)
      setData(next)
      setError('')
      if (body.action === 'CLAIM_ORDERS') setSelectedOrders(body.orderIds)
    } catch (nextError) { setError(nextError.message) }
  }
  const pool = data?.hostelPoolState
  const runnerOrders = data?.runnerOrders || []
  const waiting = data?.opportunities || []
  const claimed = runnerOrders.filter((order) => order.status === 'CLAIMED_BY_RUNNER')
  const handoff = runnerOrders.filter((order) => order.status === 'GATE_HANDOFF_VERIFIED')
  const custodyOrders = data?.custodyOrders || []
  const openFlexDrop = () => window.dispatchEvent(new CustomEvent('crumbly:open-flexdrop'))
  const toggleOrder = (id) => setSelectedOrders((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id].slice(-2))
  const activeWallet = useMemo(() => data?.wallet?.balance || 0, [data])

  return <ResponsiveSheet isOpen={open} onClose={onClose} eyebrow="Hostel Pool · Last 100m" title="Pool & Gate Custody" wide>
    <div className="relay-drawer-content">
      <p className="relay-intro">Join an open hostel pool, carry sealed neighbor bags from the gate, or collect a no-pool order from campus security.</p>
      {data && <GatePoolStatus poolState={pool} onViewPool={openFlexDrop} />}
      <div className="relay-runner-form"><strong>Runner verification</strong><div className="relay-input-row"><input value={runner.collegeEmail} onChange={(event) => setRunner((current) => ({ ...current, collegeEmail: event.target.value }))} placeholder="name@college.edu" /><input type="number" min="0" value={runner.completedOrdersCount} onChange={(event) => setRunner((current) => ({ ...current, completedOrdersCount: Number(event.target.value) }))} placeholder="Completed orders" /></div><label className="checkbox-row"><input type="checkbox" checked={runner.collegeEmailVerified} onChange={(event) => setRunner((current) => ({ ...current, collegeEmailVerified: event.target.checked }))} /> College email verified · 3+ order eligibility</label></div>
      {error && <p className="form-error">{error}</p>}
      {!data && <button className="button button-dark full-width" onClick={load}>Sync hostel pool</button>}
      {data && <>
        <div className="relay-summary"><span><strong>{waiting.length}</strong><small>bags waiting</small></span><span><strong>₹{activeWallet}</strong><small>runner credits</small></span><span><strong>{pool?.participantsCount || 0}/{pool?.targetCapacity || 6}</strong><small>pool participants</small></span></div>
        <div className="relay-orders"><h3>Student runner opportunities</h3>{waiting.length ? waiting.map((order) => <label className={`relay-order ${selectedOrders.includes(order.relayOrderId) ? 'selected' : ''}`} key={order.relayOrderId}><input type="checkbox" checked={selectedOrders.includes(order.relayOrderId)} onChange={() => toggleOrder(order.relayOrderId)} /><span><strong>{order.restaurantName}</strong><small>{order.roomNumber} · {order.bagCount} sealed bag · <ShieldCheck size={12} /> ready at security cabin</small></span><b>+₹{25 * (order.bagCount || 1)}</b></label>) : <p className="muted">No pool bags are waiting for a runner right now.</p>}</div>
        {waiting.length > 0 && <button className="button button-dark full-width" disabled={!selectedOrders.length} onClick={() => dispatch({ action: 'CLAIM_ORDERS', orderIds: selectedOrders })}>Claim selected bags</button>}
        {claimed.length > 0 && <div className="relay-step"><span className="relay-step-number">1</span><div><strong>Confirm sealed-bag handoff</strong><small>Confirm the tamper seal before leaving the security cabin.</small><div className="relay-input-row relay-otp-row"><OtpPinInput value={handoffOtp} onChange={setHandoffOtp} label="Batch handoff OTP (optional)" /><label className="checkbox-row"><input type="checkbox" checked={sealPhotoConfirmed} onChange={(event) => setSealPhotoConfirmed(event.target.checked)} /> Seal photo checked</label></div><button className="button button-outline" disabled={!sealPhotoConfirmed} onClick={() => dispatch({ action: 'VERIFY_GATE_HANDOFF', orderIds: claimed.map((order) => order.relayOrderId), batchHandoffOtp: handoffOtp, sealPhotoConfirmed })}><LockKeyhole size={14} /> Start doorstep relay</button></div></div>}
        {handoff.map((order) => <div className="relay-step relay-pin-step" key={order.relayOrderId}><span className="relay-step-number">2</span><div><strong>Deliver to {order.roomNumber}</strong><small>Ask the recipient for their exact 4-digit Delivery OTP.</small><div className="relay-input-row relay-otp-row"><OtpPinInput value={pin[order.relayOrderId] || ''} onChange={(value) => setPin((current) => ({ ...current, [order.relayOrderId]: value }))} label={`Delivery OTP for ${order.orderReference}`} /><button className="button button-dark" disabled={(pin[order.relayOrderId] || '').length !== 4} onClick={() => dispatch({ action: 'VERIFY_DOORSTEP_PIN', relayOrderId: order.relayOrderId, recipientPin: pin[order.relayOrderId] })}><CheckCircle2 size={14} /> Verify</button></div></div></div>)}
        {custodyOrders.filter((order) => order.status === 'AT_GATE_WITH_SECURITY_GUARD').map((order) => <div className="relay-custody" key={order.orderId}><AlertTriangle size={18} /><div><strong>Security Guard Custody · {order.rackSlot}</strong><small>{order.guardName} · {order.gateName}</small><p>Use the collection OTP shown in My Orders. Show it to the guard only when collecting your sealed bag.</p><div className="relay-input-row relay-otp-row"><OtpPinInput value={collectionPin[order.orderId] || ''} onChange={(value) => setCollectionPin((current) => ({ ...current, [order.orderId]: value }))} label="Collection OTP" /><button className="button button-outline" disabled={(collectionPin[order.orderId] || '').length !== 4} onClick={() => dispatch({ action: 'VERIFY_SECURITY_COLLECTION', orderId: order.orderId, collectionOtp: collectionPin[order.orderId] })}><CheckCircle2 size={14} /> Mark collected</button></div></div></div>)}
        {(data.orders || []).filter((order) => order.status === 'DELIVERED_PIN_VERIFIED').map((order) => <div className="relay-success" key={order.relayOrderId}><CheckCircle2 size={18} /><span><strong>Delivered and credited</strong><small>{order.orderReference} · +₹{25 * (order.bagCount || 1)} runner credit</small></span></div>)}
        {(data.orders || []).filter((order) => order.status === 'COLLECTED_FROM_GUARD').map((order) => <div className="relay-success" key={order.orderId}><CheckCircle2 size={18} /><span><strong>Collected from security</strong><small>{order.orderReference} · Rack {order.rackSlot}</small></span></div>)}
        <OpsTelemetryPanel traces={data.traces} unitEconomics={data.unitEconomics} compact />
      </>}
    </div>
  </ResponsiveSheet>
}

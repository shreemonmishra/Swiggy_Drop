import { CalendarClock, Check, LoaderCircle, Minus, PackagePlus, Plus } from 'lucide-react'
import { useState } from 'react'
import { api } from '../services/api'
import { useStore } from '../context/StoreContext'
import { useOpsTelemetry } from '../context/OpsTelemetryContext'
import OpsTelemetryPanel from './OpsTelemetryPanel'
import ResponsiveSheet from './ui/ResponsiveSheet'

function Stepper({ label, value, min = 0, onChange }) {
  return <div className="stepper-field"><span>{label}</span><div className="stepper-control"><button type="button" className="touch-target" onClick={() => onChange(Math.max(min, value - 1))} aria-label={`Decrease ${label}`}><Minus size={15} /></button><strong className="tabular-nums">{value}</strong><button type="button" className="touch-target" onClick={() => onChange(value + 1)} aria-label={`Increase ${label}`}><Plus size={15} /></button></div></div>
}

export function GroupOrderPanel({ onPlanUsed }) {
  const { groupPlan, groupPlanLoading, loadGroupPlan, addPlanToCart, addExamBundleToCart } = useStore()
  const { recordTelemetry } = useOpsTelemetry()
  const [form, setForm] = useState({ headcount: 4, vegCount: 2, nonVegCount: 2, maxBudget: 1000, flexDropActive: false, scheduledSlot: 'NOW' })
  const [dineoutDeals, setDineoutDeals] = useState(null)
  const [error, setError] = useState('')
  const update = (key, value) => setForm((current) => ({ ...current, [key]: Number(value) }))
  const runPlan = async (nextForm) => {
    setError('')
    if (nextForm.vegCount + nextForm.nonVegCount !== nextForm.headcount) return setError('Veg and non-veg counts must equal the headcount.')
    try { await loadGroupPlan(nextForm) } catch (nextError) { setError(nextError.message) }
  }
  const applyPreset = async (preset) => {
    if (preset.id === 'dineout') {
      setError('')
      try {
        const result = await api.getDineout()
        recordTelemetry(result)
        setDineoutDeals(result.deals || [])
      } catch (nextError) { setError(nextError.message) }
      return
    }
    if (preset.id === 'exam') {
      setError('')
      try {
        const result = await api.examSurvival({ isLateNightMode: true, maxBudget: 299, query: 'exam night' })
        recordTelemetry(result)
        if (result.bundles?.[0]) { addExamBundleToCart(result.bundles[0]); onPlanUsed?.() }
        else setError('No survival kit is available right now.')
      } catch (nextError) { setError(nextError.message) }
      return
    }
    const nextForm = { ...form, ...preset.form }
    setForm(nextForm)
    await runPlan(nextForm)
  }
  const submit = async (event) => {
    event.preventDefault()
    await runPlan(form)
  }
  return <>
    <form className="group-form" onSubmit={submit}>
      <div className="campus-presets"><small>Quick start</small><button type="button" onClick={() => applyPreset({ id: 'friends', form: { headcount: 4, vegCount: 2, nonVegCount: 2, maxBudget: 800 } })}>4 Friends • 2 Veg / 2 Non-Veg • ₹800</button><button type="button" onClick={() => applyPreset({ id: 'roommates', form: { headcount: 3, vegCount: 3, nonVegCount: 0, maxBudget: 450 } })}>3 Roommates • Pure Veg • ₹450</button><button type="button" onClick={() => applyPreset({ id: 'dineout' })}>Weekend Dineout Group Deal</button><button type="button" onClick={() => applyPreset({ id: 'exam' })}>Exam Night • Under ₹299 Instamart Kit</button></div>
      <Stepper label="Headcount" value={form.headcount} min={1} onChange={(value) => update('headcount', value)} />
      <div className="group-form-row"><Stepper label="Veg meals" value={form.vegCount} onChange={(value) => update('vegCount', value)} /><Stepper label="Non-veg meals" value={form.nonVegCount} onChange={(value) => update('nonVegCount', value)} /></div>
      <label>Maximum budget<input className="tabular-nums" type="number" min="1" max="1000" value={form.maxBudget} onChange={(event) => update('maxBudget', event.target.value)} /></label>
      <label>Delivery slot<select value={form.scheduledSlot} onChange={(event) => setForm((current) => ({ ...current, scheduledSlot: event.target.value }))}><option value="NOW">Deliver Now</option><option value="LECTURE_BREAK_13_15">1:15 PM Lecture Break Slot</option><option value="MESS_SKIP_20_00">8:00 PM Mess-Skip Dinner Drop</option></select></label>
      <label className="checkbox-row"><input type="checkbox" checked={form.flexDropActive} onChange={(event) => setForm((current) => ({ ...current, flexDropActive: event.target.checked }))} /> Use FlexDrop batch for ₹0 delivery</label>
      {error && <p className="form-error">{error}</p>}
      <button className="button button-dark full-width" disabled={groupPlanLoading}>{groupPlanLoading ? <><LoaderCircle className="spin" size={16} /> Finding exact matches…</> : 'Find group plans'}</button>
    </form>
    {dineoutDeals?.length > 0 && <div className="group-results dineout-results"><div className="group-result-note">Dineout MCP · student group slots</div>{dineoutDeals.map((deal) => <div className="group-plan-card" key={deal.dealId}><div><strong>{deal.name}</strong><small>{deal.venue} · {deal.cuisine} · ★ {deal.rating}</small><span>{deal.studentDeal} · groups of {deal.groupSize}</span><em><CalendarClock size={11} /> {deal.availableSlots?.join(' · ')}</em></div><button className="button button-outline" onClick={() => onPlanUsed?.()}>Save deal</button></div>)}</div>}
    {groupPlan?.plans?.length > 0 && <div className="group-results"><div className="group-result-note">{groupPlan.degraded ? 'Offline simulation mode · deterministic fixture data' : 'Live campus restaurants'} · {groupPlan.addressLabel} · {groupPlan.plans[0].scheduledSlotLabel}</div>{groupPlan.plans.map((plan) => <div className="group-plan-card" key={`${plan.restaurantId}-${plan.rank}`}><div><strong>{plan.restaurantName}</strong><small>{plan.items.map((item) => `${item.quantity}× ${item.name}`).join(' · ')}</small><span>₹{plan.totalPayable} total · ₹{plan.perPersonUpiSplit} max/person</span><em><CalendarClock size={11} /> {plan.scheduledSlotLabel}</em><b>Zero Checkout Shock · all taxes &amp; packaging included</b></div><button className="button button-outline" onClick={() => { addPlanToCart(plan); onPlanUsed?.() }}><Check size={15} /> Use plan</button></div>)}</div>}
    {groupPlan && !groupPlan.plans?.length && <div className="group-empty-state"><p className="form-error">{groupPlan.message}</p></div>}
    <OpsTelemetryPanel traces={groupPlan?.traces} unitEconomics={groupPlan?.unitEconomics} compact />
  </>
}

export default function GroupOrderModal({ open, onClose }) {
  return <ResponsiveSheet isOpen={open} onClose={onClose} eyebrow="Campus kitchen helper" title="Group Order & Split" wide><GroupOrderPanel onPlanUsed={onClose} /></ResponsiveSheet>
}

import { useState } from 'react'
import { MoonStar, PackagePlus, Zap } from 'lucide-react'
import { api } from '../services/api'
import { useStore } from '../context/StoreContext'
import { useOpsTelemetry } from '../context/OpsTelemetryContext'
import OpsTelemetryPanel from './OpsTelemetryPanel'
import ResponsiveSheet from './ui/ResponsiveSheet'

export function ExamSurvivalPanel() {
  const { addExamBundleToCart } = useStore()
  const { recordTelemetry } = useOpsTelemetry()
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const trigger = async () => {
    setLoading(true)
    setError('')
    try {
      const next = await api.examSurvival({ isLateNightMode: true, maxBudget: 299, query: 'exam night' })
      recordTelemetry(next)
      setResult(next)
    } catch (nextError) { setError(nextError.message) } finally { setLoading(false) }
  }
  return <div className="exam-survival-panel"><div className="exam-survival-copy"><span className="eyebrow"><MoonStar size={14} /> Midnight failover</span><h2>Exam Night Survival Mode</h2><p>When budget kitchens disappear, switch from Food MCP to Instamart MCP with a deterministic under-₹299 essentials bundle.</p><button className="button button-dark" onClick={trigger} disabled={loading}><Zap size={16} /> {loading ? 'Checking both MCPs…' : 'Find survival kits'}</button></div><div className="exam-survival-status"><strong>Food → Instamart</strong><span>{result ? `${result.foodStatus?.openRestaurants || 0} open kitchens → ${result.mode}` : 'Manual late-night trigger ready'}</span>{result?.bundles?.map((bundle) => <div className="exam-bundle" key={bundle.bundleId}><div><strong>{bundle.name}</strong><small>{bundle.items.map((item) => item.name).join(' · ')}</small><b>₹{bundle.total} · ₹0 FlexDrop · ₹20 Relay saving</b></div><button className="button button-outline" onClick={() => addExamBundleToCart(bundle)}><PackagePlus size={14} /> Load</button></div>)}{error && <small className="form-error">{error}</small>}</div><OpsTelemetryPanel traces={result?.traces} unitEconomics={result?.unitEconomics} compact /></div>
}

export default function ExamSurvivalCard({ open, onClose }) {
  const panel = <ExamSurvivalPanel />
  if (typeof open === 'boolean') return <ResponsiveSheet isOpen={open} onClose={onClose} eyebrow="Campus Hub · Late-night fallback" title="Exam Night Survival" wide>{panel}</ResponsiveSheet>
  return <section className="page-container exam-survival-card">{panel}</section>
}

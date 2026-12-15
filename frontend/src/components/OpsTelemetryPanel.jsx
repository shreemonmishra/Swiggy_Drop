import { Activity, Check, CircleDollarSign, Clock3, Copy, LoaderCircle, Minus, Play, Radio, Trash2, X, Zap } from 'lucide-react'
import { useState } from 'react'
import { useOpsTelemetry } from '../context/OpsTelemetryContext'

const CHAIN = [
  { key: 'food-mcp', label: 'Food MCP', detail: 'All-in group plan' },
  { key: 'instamart-mcp', label: 'Instamart MCP', detail: 'Exam failover' },
  { key: 'dineout-mcp', label: 'Dineout MCP', detail: 'Student slots' },
  { key: 'open-pool', label: 'Open Pool', detail: '₹0 batching' },
  { key: 'guard-custody', label: 'Guard Custody', detail: 'Rack B-2 + OTP' }
]

function traceTime(timestamp) {
  if (!timestamp) return '—'
  try { return new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) } catch { return '—' }
}

async function copyText(text) {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text)
  const textarea = document.createElement('textarea')
  textarea.value = text
  textarea.style.position = 'fixed'
  textarea.style.opacity = '0'
  document.body.appendChild(textarea)
  textarea.select()
  document.execCommand('copy')
  textarea.remove()
}

export default function OpsTelemetryPanel({ compact = false }) {
  const {
    opsViewEnabled,
    toggleOpsView,
    mcpTraces,
    clearTraces,
    runJudgeDemoSimulation,
    simulationLoading,
    simulationError
  } = useOpsTelemetry()
  const [activeTab, setActiveTab] = useState('summary')
  const [minimized, setMinimized] = useState(false)
  const [copied, setCopied] = useState(false)

  // Feature sheets still render their historical compact placement. The global instance below is the only drawer.
  if (compact) return null

  const traceJson = JSON.stringify(mcpTraces, null, 2)
  const hasTraces = mcpTraces.length > 0
  const runSimulation = async () => {
    await runJudgeDemoSimulation()
  }
  const copyTraceJson = async () => {
    try {
      await copyText(traceJson)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {}
  }

  if (!opsViewEnabled) return <button className="judge-view-pill" onClick={toggleOpsView} aria-label="Open Judge View"><Activity size={15} /><span>Judge View</span><kbd>Ctrl J</kbd></button>

  if (minimized) return <div className="ops-minimized-bar"><button onClick={() => setMinimized(false)}><Activity size={14} /><strong>+₹94 Margin</strong><span>•</span><span>5-step campus chain</span></button><button className="ops-minimized-close" onClick={toggleOpsView} aria-label="Close Judge View"><X size={14} /></button></div>

  return <aside className="judge-ops-drawer" aria-label="Judge and Ops View">
    <header className="judge-ops-header">
      <div><p className="judge-ops-eyebrow"><Activity size={13} /> Judge / Ops View</p><h2>Campus impact console</h2><small>Keyboard shortcut: Ctrl+J / Cmd+J</small></div>
      <div className="judge-ops-header-actions"><button onClick={() => setMinimized(true)} aria-label="Minimize Judge View"><Minus size={16} /></button><button onClick={toggleOpsView} aria-label="Close Judge View"><X size={16} /></button></div>
    </header>
    <div className="judge-ops-tabs" role="tablist" aria-label="Telemetry views"><button className={activeTab === 'summary' ? 'active' : ''} onClick={() => setActiveTab('summary')} role="tab" aria-selected={activeTab === 'summary'}><Zap size={14} /> Impact Summary</button><button className={activeTab === 'logs' ? 'active' : ''} onClick={() => setActiveTab('logs')} role="tab" aria-selected={activeTab === 'logs'}><Radio size={14} /> Raw MCP Logs <span>{mcpTraces.length}</span></button></div>
    <div className="judge-ops-body">
      {activeTab === 'summary' ? <>
        <div className="ops-kpi-grid">
          <article className="ops-kpi"><span><CircleDollarSign size={13} /> Margin vs. Coupons</span><strong>+₹94</strong><small>/order versus <b>-₹38/order</b></small></article>
          <article className="ops-kpi"><span><Clock3 size={13} /> Gate Dwell Saved</span><strong>14 mins</strong><small>/order · <b>97% faster handoff</b></small></article>
          <article className="ops-kpi"><span><Activity size={13} /> AOV Multiplier</span><strong>4.2x</strong><small>₹180 solo <b>→ ₹760 group cart</b></small></article>
        </div>
        <section className="ops-chain-section"><div className="ops-section-label"><strong>MCP chain</strong><small>server-side calls only</small></div><div className="ops-chain-pills">{CHAIN.map((step) => <span className={`ops-chain-pill ${hasTraces ? 'live' : 'ready'}`} key={step.key}><i /> <b>{step.label}</b><em>{step.detail}</em></span>)}</div></section>
        <button className="ops-simulate-button" onClick={runSimulation} disabled={simulationLoading}><span className="ops-simulate-icon">{simulationLoading ? <LoaderCircle className="spin" size={16} /> : <Play size={15} fill="currentColor" />}</span><span><strong>{simulationLoading ? 'Simulating campus rush…' : 'Simulate Live Campus Rush'}</strong><small>Food → Instamart → Dineout → Pool → Guard, sequentially</small></span></button>
        {simulationError && <p className="ops-simulation-error">{simulationError}</p>}
        {!hasTraces && <p className="ops-empty-note">No MCP calls recorded yet. Run the simulation to populate the trace drawer.</p>}
      </> : <section className="ops-raw-logs"><div className="ops-log-toolbar"><div><strong>Raw MCP Logs</strong><small>{mcpTraces.length} calls retained in this session</small></div><div><button onClick={copyTraceJson} disabled={!mcpTraces.length}>{copied ? <><Check size={13} /> Copied</> : <><Copy size={13} /> Copy Trace JSON</>}</button><button onClick={clearTraces} disabled={!mcpTraces.length}><Trash2 size={13} /> Clear</button></div></div>{mcpTraces.length ? <div className="ops-log-list">{mcpTraces.slice().reverse().map((trace, index) => <article className="ops-log-row" key={`${trace.traceId || 'trace'}-${index}`}><div className="ops-log-main"><strong>{trace.domain || trace.server || 'MCP'} <span>·</span> {trace.tool || 'unknown_tool'}</strong><small>{traceTime(trace.timestamp)} · {trace.traceId || 'no trace id'}</small></div><div className="ops-log-meta"><b>{Number(trace.latencyMs || trace.durationMs || 0)}ms</b><span className={trace.degraded ? 'degraded' : 'live'}>{trace.degraded ? 'degraded' : 'live'}</span></div></article>)}</div> : <div className="ops-log-empty"><Radio size={20} /><p>No raw MCP traces yet.</p><button onClick={runSimulation} disabled={simulationLoading}><Play size={13} /> Run simulation</button></div>}</section>}
    </div>
    <footer className="judge-ops-footer"><span><i className="ops-status-dot" /> Demo-safe telemetry · no live order placement</span><button onClick={toggleOpsView}>Close</button></footer>
  </aside>
}

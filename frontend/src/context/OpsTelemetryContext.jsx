import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api } from '../services/api'

const OpsTelemetryContext = createContext(null)
const EMPTY_ECONOMICS = { riderMinutesSaved: 0, contributionMarginGained: 0, aovLift: 0 }

function initialValue(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key) || JSON.stringify(fallback)) } catch { return fallback }
}

function persist(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch {}
}

export function OpsTelemetryProvider({ children }) {
  const [opsViewEnabled, setOpsViewEnabled] = useState(() => initialValue('crumbly_ops_view', false))
  const [mcpTraces, setMcpTraces] = useState([])
  const [sessionUnitEconomics, setSessionUnitEconomics] = useState(() => initialValue('crumbly_ops_economics', EMPTY_ECONOMICS))
  const [simulationLoading, setSimulationLoading] = useState(false)
  const [simulationError, setSimulationError] = useState('')

  const setOpsView = useCallback((nextValue) => {
    setOpsViewEnabled((current) => {
      const next = typeof nextValue === 'function' ? nextValue(current) : nextValue
      persist('crumbly_ops_view', next)
      return next
    })
  }, [])

  const toggleOpsView = useCallback(() => setOpsView((enabled) => !enabled), [setOpsView])

  useEffect(() => {
    const handleShortcut = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'j') {
        event.preventDefault()
        toggleOpsView()
      }
    }
    document.addEventListener('keydown', handleShortcut)
    return () => document.removeEventListener('keydown', handleShortcut)
  }, [toggleOpsView])

  const recordTelemetry = useCallback((payload = {}) => {
    const traces = Array.isArray(payload.traces) ? payload.traces.filter(Boolean) : []
    if (traces.length) setMcpTraces((current) => [...current, ...traces].slice(-100))
    if (payload.unitEconomics) setSessionUnitEconomics((current) => {
      const next = {
        riderMinutesSaved: current.riderMinutesSaved + Number(payload.unitEconomics.riderMinutesSaved || 0),
        contributionMarginGained: current.contributionMarginGained + Number(payload.unitEconomics.netMarginDelta ?? payload.unitEconomics.netMarginGained ?? 0),
        aovLift: current.aovLift + Number(payload.unitEconomics.aovLift || 0)
      }
      persist('crumbly_ops_economics', next)
      return next
    })
  }, [])

  const clearTraces = useCallback(() => {
    setMcpTraces([])
    setSessionUnitEconomics(EMPTY_ECONOMICS)
    setSimulationError('')
    persist('crumbly_ops_economics', EMPTY_ECONOMICS)
  }, [])

  const runJudgeDemoSimulation = useCallback(async () => {
    if (simulationLoading) return []
    setOpsView(true)
    setSimulationLoading(true)
    setSimulationError('')
    const results = []
    const failures = []
    const calls = [
      ['food-mcp', () => api.createGroupPlan({ headcount: 4, vegCount: 2, nonVegCount: 2, maxBudget: 800, flexDropActive: true, scheduledSlot: 'NOW' })],
      ['instamart-mcp', () => api.examSurvival({ isLateNightMode: true, maxBudget: 299, query: 'exam night' })],
      ['dineout-mcp', () => api.getDineout()],
      ['open-pool', () => api.getPool()],
      ['guard-custody', () => api.getRelay('?hasOpenPool=false')]
    ]
    try {
      for (const [name, call] of calls) {
        try {
          const result = await call()
          recordTelemetry(result)
          results.push({ name, result })
        } catch (error) {
          failures.push(`${name}: ${error.message}`)
        }
      }
      if (failures.length) setSimulationError(failures.join(' · '))
      return results
    } finally {
      setSimulationLoading(false)
    }
  }, [recordTelemetry, setOpsView, simulationLoading])

  const value = useMemo(() => ({
    opsViewEnabled,
    toggleOpsView,
    mcpTraces,
    sessionUnitEconomics,
    recordTelemetry,
    clearTraces,
    runJudgeDemoSimulation,
    simulationLoading,
    simulationError
  }), [opsViewEnabled, toggleOpsView, mcpTraces, sessionUnitEconomics, recordTelemetry, clearTraces, runJudgeDemoSimulation, simulationLoading, simulationError])

  return <OpsTelemetryContext.Provider value={value}>{children}</OpsTelemetryContext.Provider>
}

export const useOpsTelemetry = () => useContext(OpsTelemetryContext)

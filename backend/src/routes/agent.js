import { Router } from 'express'
import { runCampusAgent } from '../lib/campus-agent.js'

const router = Router()

router.post('/', async (req, res) => {
  try {
    const result = await runCampusAgent({
      message: req.body?.message,
      hostelBlock: req.body?.hostelBlock,
      history: req.body?.history
    })
    return res.status(200).json(result)
  } catch (error) {
    return res.status(200).json({
      ok: false,
      blocked: false,
      intent: 'ERROR',
      reply: 'I could not complete that campus lookup. Please try again or use the dedicated Campus Hub tools.',
      cards: [],
      suggestedActions: [],
      guardrailReason: 'SAFE_FALLBACK',
      traces: [{
        traceId: `agent-error-${Date.now()}`,
        timestamp: new Date().toISOString(),
        domain: 'campus-agent',
        server: 'campus-agent',
        tool: 'agent',
        status: 'ERROR',
        degraded: true
      }]
    })
  }
})

export default router

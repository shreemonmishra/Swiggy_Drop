import { Router } from 'express'
import { runExamSurvival } from '../lib/exam-survival.js'

const router = Router()

router.post('/', async (req, res, next) => {
  try {
    const result = await runExamSurvival({
      isLateNightMode: req.body.isLateNightMode === true,
      maxBudget: req.body.maxBudget || 299,
      query: req.body.query || 'exam night',
      addressId: req.body.addressId
    })
    res.json({ ok: true, ...result })
  } catch (error) {
    next(error)
  }
})

export default router

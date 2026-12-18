import { Router } from 'express'
import { callInstamartMCP, resolveHostelAddress } from '../lib/mcp-client.js'

const router = Router()

router.get('/', async (req, res, next) => {
  try {
    const address = await resolveHostelAddress('im')
    const search = await callInstamartMCP('search_products', {
      addressId: address.addressId,
      query: req.query.query || req.query.q || ''
    })
    let products = Array.isArray(search.data?.products) ? search.data.products : []
    if (req.query.category) products = products.filter((product) => product.category === req.query.category)
    if (req.query.inStock === 'true') products = products.filter((product) => product.inStock !== false)
    const categories = [...new Set(products.map((product) => product.category).filter(Boolean))]
    res.json({
      ok: true,
      products,
      total: products.length,
      categories,
      addressId: address.addressId,
      addressLabel: address.label,
      degraded: Boolean(address.degraded || search.degraded),
      traces: [address.trace, search.trace].filter(Boolean)
    })
  } catch (error) {
    next(error)
  }
})

export default router

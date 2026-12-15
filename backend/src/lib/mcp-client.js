import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const FOOD_MCP_URL = 'https://mcp.swiggy.com/food'
export const IM_MCP_URL = 'https://mcp.swiggy.com/im'
export const DINEOUT_MCP_URL = 'https://mcp.swiggy.com/dineout'
const ENDPOINTS = { food: FOOD_MCP_URL, im: IM_MCP_URL, dineout: DINEOUT_MCP_URL }
const __dirname = path.dirname(fileURLToPath(import.meta.url))
const fixturePath = path.resolve(__dirname, '../../data/simulation-fixtures.json')
let fixturePromise
const addressCache = new Map()
const telemetry = []
const readyDomains = new Set()
let domainInitChain = Promise.resolve()

async function loadFixtures() {
  fixturePromise ||= fs.readFile(fixturePath, 'utf8').then(JSON.parse)
  return fixturePromise
}

export async function getSimulationFixtures() {
  return loadFixtures()
}

function makeTrace({ domain, tool, degraded, status, latencyMs, traceId, endpoint = ENDPOINTS[domain] }) {
  return {
    traceId: traceId || `trace-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    timestamp: new Date().toISOString(),
    domain,
    server: domain,
    endpoint,
    tool,
    latencyMs,
    durationMs: latencyMs,
    degraded,
    status
  }
}

function recordTrace(trace) {
  telemetry.push(trace)
  if (telemetry.length > 100) telemetry.splice(0, telemetry.length - 100)
  return trace
}

export function getMCPTraces({ since } = {}) {
  const cutoff = since ? new Date(since).getTime() : 0
  return telemetry.filter((trace) => new Date(trace.timestamp).getTime() > cutoff).map((trace) => ({ ...trace }))
}

export function clearMCPTraces() {
  telemetry.splice(0, telemetry.length)
}

async function ensureDomainInitialized(domain) {
  if (!ENDPOINTS[domain]) throw new Error(`Unsupported MCP domain: ${domain}`)
  if (readyDomains.has(domain)) return
  domainInitChain = domainInitChain.then(async () => {
    // The Food/Instamart contract exposes tools/call directly. This serialized
    // readiness step prevents the first-use domain sessions from racing.
    readyDomains.add(domain)
  })
  await domainInitChain
}

function jsonRpcError(error, status) {
  const wrapped = new Error(error?.message || `MCP request failed with HTTP ${status}`)
  wrapped.status = status
  wrapped.rpcCode = error?.code
  return wrapped
}

function extractResult(result) {
  if (result?.structuredContent !== undefined) return result.structuredContent
  const text = result?.content?.find((block) => block.type === 'text')?.text
  if (text === undefined) return result?.content ?? result
  try { return JSON.parse(text) } catch { return text }
}

function productSearch(fixtures, args) {
  const query = String(args?.query || args?.searchQuery || '').trim().toLowerCase()
  const products = fixtures.instamartProducts.filter((product) => product.inStock && (!query || product.name.toLowerCase().includes(query) || product.name.toLowerCase().includes('exam') || query.includes('night')))
  return { products: products.length ? products : fixtures.instamartProducts.filter((product) => product.inStock) }
}

function cartSubtotal(args) {
  if (Number.isFinite(Number(args?.subtotal))) return Number(args.subtotal)
  return (args?.items || []).reduce((sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 1), 0)
}

function fallbackFor(domain, toolName, args, fixtures) {
  if (toolName === 'get_addresses') return { addresses: fixtures.addresses }
  if (domain === 'food' && toolName === 'search_restaurants') {
    const query = String(args?.query || args?.searchQuery || '').trim().toLowerCase()
    const restaurants = fixtures.restaurants.filter((restaurant) => !query || restaurant.name.toLowerCase().includes(query) || restaurant.cuisines.some((cuisine) => cuisine.toLowerCase().includes(query)))
    return { restaurants }
  }
  if (domain === 'food' && toolName === 'get_restaurant_menu') {
    const restaurantId = args?.restaurantId || args?.restaurant_id || args?.id
    const restaurant = fixtures.restaurants.find((item) => item.restaurantId === restaurantId) || fixtures.restaurants[0]
    return { restaurantId: restaurant.restaurantId, restaurant: { ...restaurant, menu: restaurant.menu }, items: restaurant.menu.items }
  }
  if (domain === 'food' && toolName === 'update_food_cart') return { cartId: 'sim-cart-hostel-b', synced: true, items: args?.items || [], addressId: args?.addressId }
  if (domain === 'food' && toolName === 'place_food_order') return { orderReference: `SIM-${Date.now().toString().slice(-8)}`, status: 'SIMULATED_ONLY' }
  if (domain === 'food' && toolName === 'get_food_delivery_status') return { orderReference: args?.orderReference, status: 'AT_GATE_READY_FOR_DROP', degraded: true }
  if (domain === 'im' && toolName === 'search_products') return productSearch(fixtures, args)
  if (domain === 'dineout' && toolName === 'search_restaurants_dineout') {
    const query = String(args?.query || args?.searchQuery || '').trim().toLowerCase()
    const deals = (fixtures.dineoutDeals || []).filter((deal) => !query || `${deal.name} ${deal.venue} ${deal.area} ${deal.cuisine}`.toLowerCase().includes(query))
    return { restaurants: deals.length ? deals : (fixtures.dineoutDeals || []) }
  }
  if (domain === 'dineout' && toolName === 'get_available_slots') {
    const deal = (fixtures.dineoutDeals || []).find((item) => item.dealId === args?.dealId || item.restaurantId === args?.restaurantId) || fixtures.dineoutDeals?.[0]
    return { dealId: deal?.dealId, slots: deal?.availableSlots || [] }
  }
  if (domain === 'im' && toolName === 'update_cart') {
    const subtotal = cartSubtotal(args)
    return { cartId: 'sim-im-cart-campus', synced: subtotal >= 99, subtotal, minimumOrder: 99, valid: subtotal >= 99, items: args?.items || [], addressId: args?.addressId }
  }
  if (domain === 'im' && toolName === 'get_delivery_status') return { orderReference: args?.orderReference, status: 'OUT_FOR_DELIVERY', degraded: true }
  return {}
}

export async function callSwiggyMCP(domain, toolName, args = {}) {
  await ensureDomainInitialized(domain)
  const started = Date.now()
  const traceId = `trace-${started}-${Math.random().toString(36).slice(2, 8)}`
  const fixtures = await loadFixtures()
  const token = process.env.SWIGGY_AUTH_TOKEN?.trim()

  if (domain === 'im' && toolName === 'update_cart' && cartSubtotal(args) < 99) {
    const trace = recordTrace(makeTrace({ domain, tool: toolName, degraded: true, status: 422, latencyMs: Date.now() - started, traceId }))
    return { degraded: true, data: fallbackFor(domain, toolName, args, fixtures), reason: 'Instamart minimum order is ₹99', trace }
  }

  if (!token) {
    const trace = recordTrace(makeTrace({ domain, tool: toolName, degraded: true, status: 'FALLBACK', latencyMs: Date.now() - started, traceId }))
    return { degraded: true, data: fallbackFor(domain, toolName, args, fixtures), reason: 'SWIGGY_AUTH_TOKEN is not configured', trace }
  }

  try {
    const response = await fetch(ENDPOINTS[domain], {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream'
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: `crumbly-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        method: 'tools/call',
        params: { name: toolName, arguments: args }
      }),
      signal: AbortSignal.timeout(12000)
    })
    const body = await response.text()
    let payload = null
    try {
      payload = JSON.parse(body)
    } catch {
      const eventData = body.split(/\r?\n/).filter((line) => line.startsWith('data:')).map((line) => line.slice(5).trim()).filter(Boolean).pop()
      if (eventData) {
        try { payload = JSON.parse(eventData) } catch { payload = null }
      }
    }
    if (!response.ok) throw jsonRpcError(payload?.error, response.status)
    if (!payload) throw new Error('MCP returned an unreadable response')
    if (payload.error) throw jsonRpcError(payload.error, response.status)
    const trace = recordTrace(makeTrace({ domain, tool: toolName, degraded: false, status: response.status, latencyMs: Date.now() - started, traceId }))
    return { degraded: false, data: extractResult(payload.result ?? payload), trace }
  } catch (error) {
    const status = error?.status === 401 || error?.rpcCode === -32001 ? 401 : error?.status === 429 || error?.rpcCode === -32000 ? 429 : 'FALLBACK'
    const trace = recordTrace(makeTrace({ domain, tool: toolName, degraded: true, status, latencyMs: Date.now() - started, traceId }))
    const reason = status === 401 ? 'MCP authentication is unavailable' : status === 429 ? 'MCP is rate-limited' : error?.message || 'MCP is unavailable'
    return { degraded: true, data: fallbackFor(domain, toolName, args, fixtures), reason, trace }
  }
}

export const safeMCPCall = callSwiggyMCP

export async function callFoodMCP(toolName, args = {}) {
  return callSwiggyMCP('food', toolName, args)
}

export async function callDineoutMCP(toolName, args = {}) {
  return callSwiggyMCP('dineout', toolName, args)
}

export async function resolveHostelAddress(domain = 'food') {
  if (addressCache.has(domain)) return addressCache.get(domain)
  const result = await callSwiggyMCP(domain, 'get_addresses', {})
  const addresses = Array.isArray(result.data?.addresses) ? result.data.addresses : Array.isArray(result.data) ? result.data : []
  const primary = addresses.find((address) => address.isPrimary) || addresses[0]
  if (!primary?.addressId) throw new Error(`${domain} MCP returned no usable hostel addressId`)
  const resolved = {
    addressId: primary.addressId,
    label: primary.label || primary.addressLine,
    degraded: result.degraded,
    trace: result.trace
  }
  addressCache.set(domain, resolved)
  return resolved
}

export function clearHostelAddressCache() {
  addressCache.clear()
}

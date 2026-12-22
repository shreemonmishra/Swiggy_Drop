import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { api } from '../services/api'
import { restaurants as seedRestaurants } from '../data/catalogue'
import { useOpsTelemetry } from './OpsTelemetryContext'

const StoreContext = createContext(null)
const FLEXDROP_WINDOW_MS = 15 * 60 * 1000
const CART_STORAGE_KEY = 'crumbly_cart'
const ORDERS_STORAGE_KEY = 'crumbly_orders'
const USER_STORAGE_KEY = 'crumbly_user'
const TOKEN_STORAGE_KEY = 'crumbly_token'
const GUEST_ID_STORAGE_KEY = 'crumbly_guest_id'
const MESS_SKIP_STORAGE_PREFIX = 'crumbly_mess_skip_'
const MESS_SKIP_CREDIT_VALUE = 65
const DEFAULT_POOLS = [
  { poolId: 'POOL-GATE2-B', label: 'Main Gate #2 · Hostel Block B', slotsFilled: 2, targetCapacity: 3, etaMins: 5, status: 'OPEN', pickerName: null, riderHandoverOtp: '4829' },
  { poolId: 'POOL-GATE1-A', label: 'Hostel Block A · Main Gate #1', slotsFilled: 1, targetCapacity: 3, etaMins: 5, status: 'OPEN', pickerName: null, riderHandoverOtp: '4829' },
  { poolId: 'POOL-LIB-01', label: 'Library Atrium · Drop Point', slotsFilled: 1, targetCapacity: 3, etaMins: 5, status: 'OPEN', pickerName: null, riderHandoverOtp: '4829' }
]

function getMessSkipStorageKey(currentUser) {
  const identity = currentUser?.id || currentUser?._id || currentUser?.email
  return identity ? `${MESS_SKIP_STORAGE_PREFIX}${String(identity).toLowerCase()}` : null
}

function createSignedOutMessSkipState() {
  return {
    isSkippedTonight: false,
    campusCredits: 0,
    applyCreditsToCart: false,
    ledgerTransactions: [],
    splitTabs: []
  }
}

function createDefaultSignedInMessSkipState() {
  const now = Date.now()
  return {
    isSkippedTonight: false,
    campusCredits: 65,
    applyCreditsToCart: false,
    ledgerTransactions: [
      {
        id: 'tx-seed-1',
        type: 'credit',
        title: 'Lunch Mess-Skip Trade-In',
        subtitle: 'Hostel Mess Allowance Converted',
        amount: 65,
        timestamp: new Date(now - 5 * 3600 * 1000).toISOString()
      }
    ],
    splitTabs: [
      {
        id: 'tab-seed-1',
        roommate: 'Aarav',
        description: 'Late Night Biryani',
        amount: 85,
        direction: 'receive',
        settled: false,
        createdAt: new Date(now - 14 * 3600 * 1000).toISOString()
      },
      {
        id: 'tab-seed-2',
        roommate: 'Riya',
        description: 'Cold Coffee',
        amount: 40,
        direction: 'pay',
        settled: false,
        createdAt: new Date(now - 26 * 3600 * 1000).toISOString()
      }
    ]
  }
}

function readMessSkipState(currentUser) {
  if (!hasActiveSession(currentUser)) return createSignedOutMessSkipState()
  const key = getMessSkipStorageKey(currentUser)
  if (!key) return createDefaultSignedInMessSkipState()
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return createDefaultSignedInMessSkipState()
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return createDefaultSignedInMessSkipState()
    return {
      isSkippedTonight: Boolean(parsed.isSkippedTonight),
      campusCredits: Math.max(0, Number(parsed.campusCredits ?? 65)),
      applyCreditsToCart: Boolean(parsed.applyCreditsToCart),
      ledgerTransactions: Array.isArray(parsed.ledgerTransactions) ? parsed.ledgerTransactions : [],
      splitTabs: Array.isArray(parsed.splitTabs) ? parsed.splitTabs : []
    }
  } catch {
    return createDefaultSignedInMessSkipState()
  }
}

function getTokenExpiryMs(token) {
  if (!token || typeof token !== 'string' || token === 'null' || token === 'undefined') return null
  const parts = token.split('.')
  if (parts.length !== 3) return null
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/')
    const payload = JSON.parse(atob(base64))
    return typeof payload?.exp === 'number' ? payload.exp * 1000 : null
  } catch {
    return null
  }
}

function isTokenValid(token) {
  if (!token || typeof token !== 'string' || token === 'null' || token === 'undefined') return false
  const parts = token.split('.')
  if (parts.length !== 3) return true
  const expiryMs = getTokenExpiryMs(token)
  if (expiryMs === null) {
    try {
      const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/')
      JSON.parse(atob(base64))
      return true
    } catch {
      return false
    }
  }
  return Date.now() < expiryMs
}

function clearPersistedCartAndOrders() {
  for (const key of [CART_STORAGE_KEY, ORDERS_STORAGE_KEY, GUEST_ID_STORAGE_KEY]) {
    localStorage.removeItem(key)
    sessionStorage.removeItem(key)
  }
}

function clearPersistedAuth() {
  clearPersistedCartAndOrders()
  for (const key of [USER_STORAGE_KEY, TOKEN_STORAGE_KEY]) {
    localStorage.removeItem(key)
    sessionStorage.removeItem(key)
  }
}

function readAuthenticatedUser() {
  try {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY)
    const rawUser = localStorage.getItem(USER_STORAGE_KEY)
    if (!isTokenValid(token) || !rawUser || rawUser === 'null') {
      clearPersistedAuth()
      return null
    }
    const parsed = JSON.parse(rawUser)
    if (!parsed || typeof parsed !== 'object') {
      clearPersistedAuth()
      return null
    }
    return parsed
  } catch {
    clearPersistedAuth()
    return null
  }
}

function hasActiveSession(currentUser) {
  return Boolean(currentUser && isTokenValid(localStorage.getItem(TOKEN_STORAGE_KEY)))
}

function readSavedArray(key) {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || '[]')
    return Array.isArray(saved) ? saved : []
  } catch {
    return []
  }
}

function normalizeOrderItem(item) {
  const menuItemId = item.menu_item_id || item.menuItemId || item.id
  const isVeg = item.isVeg ?? item.veg ?? true
  return { ...item, id: item.id || menuItemId, menu_item_id: menuItemId, isVeg, veg: isVeg, quantity: Number(item.quantity || 1), price: Number(item.price || 0) }
}

function toUnifiedOrder(rawOrder, payload) {
  const items = (payload.items || rawOrder.items || []).map(normalizeOrderItem)
  const totalPayable = Number(payload.billing?.totalPayable ?? payload.total ?? 0)
  const securityCustody = rawOrder.securityCustody || rawOrder.confirmationReceipt?.securityCustody || payload.securityCustody
  const isSecurityCustody = rawOrder.deliveryMode === 'SECURITY_GUARD' || rawOrder.confirmationReceipt?.deliveryMode === 'SECURITY_GUARD' || Boolean(securityCustody)
  const poolInfo = rawOrder.confirmationReceipt?.hostelPool || payload.pool || {}
  const poolClosesAt = Number(poolInfo.poolClosesAt || payload.poolClosesAt || Date.now() + FLEXDROP_WINDOW_MS)
  return {
    ...rawOrder,
    id: rawOrder.id || securityCustody?.orderId || `CB-${Date.now().toString().slice(-7)}`,
    orderReference: rawOrder.orderReference || securityCustody?.orderReference || `SIM-CAMPUS-${Date.now().toString().slice(-8)}`,
    restaurantId: payload.restaurantId || rawOrder.restaurantId,
    restaurantName: payload.restaurantName || rawOrder.restaurantName || items[0]?.restaurantName || 'Campus kitchen',
    items,
    billing: { ...(payload.billing || {}), totalPayable, perPersonUpiSplit: Math.ceil(totalPayable / Math.max(1, Number(payload.headcount || 1))), deliveryFee: Number(payload.billing?.deliveryFee || 0) },
    total: totalPayable,
    status: isSecurityCustody ? (securityCustody?.status || 'AT_GATE_WITH_SECURITY_GUARD') : 'POOL_OPEN_EDITABLE',
    createdAt: rawOrder.createdAt || new Date().toISOString(),
    eta: rawOrder.eta ?? 5,
    deliveryMode: isSecurityCustody ? 'SECURITY_GUARD' : 'POOL_RELAY',
    securityCustody: isSecurityCustody ? securityCustody : null,
    flexDropPool: {
      isPooled: !isSecurityCustody,
      poolId: `POOL-${Date.now().toString(36).toUpperCase()}`,
      hostelBlock: poolInfo.hostelBlock || 'Hostel Block B',
      poolClosesAt,
      participantsCount: Number(poolInfo.participantsCount || 3),
      targetCapacity: Number(poolInfo.targetCapacity || 3),
      primaryPicker: 'You',
      riderHandoverOtp: '4829',
      members: ['You', 'Aarav Sharma', 'Riya Patel'],
      poolMates: [
        { id: 'mate-2', orderId: `ORD-POOL-${Date.now().toString().slice(-4)}-2`, name: 'Aarav Sharma', room: 'Room 204, Hostel Block B', itemsSummary: '1 × Chicken Biryani Bowl', otp: '7319' },
        { id: 'mate-3', orderId: `ORD-POOL-${Date.now().toString().slice(-4)}-3`, name: 'Riya Patel', room: 'Room 208, Hostel Block B', itemsSummary: '1 × Paneer Tikka Wrap', otp: '9142' }
      ]
    }
  }
}

export function StoreProvider({ children }) {
  const [restaurants, setRestaurants] = useState(seedRestaurants)
  const [user, setUser] = useState(readAuthenticatedUser)
  const [cart, setCart] = useState(() => (hasActiveSession(user) ? readSavedArray(CART_STORAGE_KEY) : []))
  const [location, setLocation] = useState(() => localStorage.getItem('crumbly_location') || 'Indiranagar, Bengaluru')
  const [orders, setOrders] = useState(() => (hasActiveSession(user) ? readSavedArray(ORDERS_STORAGE_KEY) : []))
  const [ordersOpen, setOrdersOpen] = useState(false)
  const [toast, setToast] = useState(null)
  const [campusAddress, setCampusAddress] = useState(null)
  const [groupPlan, setGroupPlan] = useState(null)
  const [groupPlanLoading, setGroupPlanLoading] = useState(false)
  const [flexDrop, setFlexDrop] = useState(null)
  const [flexDropJoined, setFlexDropJoined] = useState(false)
  const [messSkipState, setMessSkipState] = useState(() => readMessSkipState(readAuthenticatedUser()))
  const [swiggyCashBalance, setSwiggyCashBalance] = useState(() => Number(localStorage.getItem('crumbly_swiggy_cash') || 0))
  const [availablePools, setAvailablePools] = useState(DEFAULT_POOLS)
  const [selectedPoolOption, setSelectedPoolOption] = useState({ mode: 'join', poolId: 'POOL-GATE2-B', label: 'Main Gate #2 · Hostel Block B' })
  const [guardCustodyRouting, setGuardCustodyRouting] = useState(false)
  const { recordTelemetry } = useOpsTelemetry()

  useEffect(() => {
    api.getRestaurants()
      .then((data) => {
        if (data.restaurants?.length) setRestaurants(data.restaurants)
        else console.warn('[Crumbly] GET /api/restaurants returned empty; using static catalogue.js fallback.')
      })
      .catch((error) => {
        console.warn('[Crumbly] Unable to load authoritative /api/restaurants; falling back to static catalogue.js:', error?.message || error)
      })
    api.getPool().then((data) => {
      recordTelemetry(data)
      setFlexDrop({ ...(data.pool || data.hostelPoolState), loadedAt: Date.now() })
      setCampusAddress({ addressId: data.addressId, label: data.addressLabel, degraded: data.degraded })
      if (Array.isArray(data.pools) && data.pools.length) setAvailablePools(data.pools)
    }).catch(() => {})
  }, [recordTelemetry])
  useEffect(() => {
    if (!hasActiveSession(user)) {
      clearPersistedCartAndOrders()
      return
    }
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart))
  }, [cart, user])
  useEffect(() => localStorage.setItem('crumbly_location', location), [location])
  useEffect(() => {
    if (!hasActiveSession(user)) {
      clearPersistedCartAndOrders()
      return
    }
    localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(orders))
  }, [orders, user])
  useEffect(() => {
    if (!hasActiveSession(user)) return
    const key = getMessSkipStorageKey(user)
    if (key) localStorage.setItem(key, JSON.stringify(messSkipState))
  }, [messSkipState, user])
  useEffect(() => {
    if (!user) return undefined
    const verifySession = () => {
      if (!hasActiveSession(user)) {
        setUser(null)
        setCart([])
        setOrders([])
        setFlexDropJoined(false)
        setMessSkipState(createSignedOutMessSkipState())
        clearPersistedAuth()
      }
    }
    verifySession()
    const expiryMs = getTokenExpiryMs(localStorage.getItem(TOKEN_STORAGE_KEY))
    const expiryTimer = expiryMs !== null ? setTimeout(verifySession, Math.min(2147483647, Math.max(0, expiryMs - Date.now()))) : null
    window.addEventListener('storage', verifySession)
    window.addEventListener('focus', verifySession)
    return () => {
      if (expiryTimer) clearTimeout(expiryTimer)
      window.removeEventListener('storage', verifySession)
      window.removeEventListener('focus', verifySession)
    }
  }, [user])
  useEffect(() => { if (toast) { const timer = setTimeout(() => setToast(null), 2800); return () => clearTimeout(timer) } }, [toast])
  useEffect(() => {
    const timer = setInterval(() => {
      setOrders((current) => {
        const now = Date.now()
        let changed = false
        const next = current.map((order) => {
          if (!order.flexDropPool?.isPooled || order.status === 'DELIVERED' || order.status === 'AT_GATE_WITH_SECURITY_GUARD' || order.status === 'SECURITY_GUARD_CUSTODY' || order.status === 'COLLECTED_FROM_GUARD' || order.status === 'COLLECTED') return order
          const closesAt = Number(order.flexDropPool.poolClosesAt)
          const nextStatus = now >= closesAt + 20 * 60 * 1000 ? 'DELIVERED' : now >= closesAt + 5 * 60 * 1000 ? 'POOL_AT_GATE' : now >= closesAt ? 'POOL_DISPATCHED' : 'POOL_OPEN_EDITABLE'
          if (nextStatus !== order.status) {
            changed = true
            return { ...order, status: nextStatus, eta: nextStatus === 'DELIVERED' ? 0 : nextStatus === 'POOL_AT_GATE' ? 5 : order.eta }
          }
          return order
        })
        return changed ? next : current
      })
    }, 1000)
    return () => clearInterval(timer)
  }, [])

  const notify = (message, type = 'success') => setToast({ message, type })
  const openOrdersDrawer = () => setOrdersOpen(true)
  const closeOrdersDrawer = () => setOrdersOpen(false)
  const cartRestaurant = cart[0]?.restaurantId ? restaurants.find((r) => r.id === cart[0].restaurantId || r.restaurantId === cart[0].restaurantId) : null
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0)
  const hasOpenPool = !guardCustodyRouting && flexDrop?.hasOpenPool === true
  const deliveryFee = subtotal === 0 || hasOpenPool || flexDropJoined || subtotal > 599 ? 0 : 35
  const packagingCharge = subtotal === 0 ? 0 : 15
  const platformFee = subtotal === 0 ? 0 : 6
  const taxes = Math.round(subtotal * 0.05)
  const total = subtotal + packagingCharge + deliveryFee + platformFee + taxes
  const campusCreditDiscount = hasActiveSession(user) && messSkipState.applyCreditsToCart && total > 0
    ? Math.min(Number(messSkipState.campusCredits || 0), total)
    : 0
  const payableTotal = Math.max(0, total - campusCreditDiscount)

  const addToCart = (food, restaurant) => {
    if (!hasActiveSession(user)) {
      notify('Please sign in to add items to your cart', 'error')
      return
    }
    const normalizedFood = { ...food, id: food.id || food.menu_item_id || food.skuId }
    const restaurantId = restaurant.id || restaurant.restaurantId
    if (!normalizedFood.id || !restaurantId) return
    if (cart.length && cart[0].restaurantId !== restaurantId) {
      if (!window.confirm('Your cart has items from another restaurant. Clear it and add this item?')) return
      setCart([])
    }
    setCart((current) => {
      const existing = current.find((item) => item.id === normalizedFood.id)
      return existing ? current.map((item) => item.id === normalizedFood.id ? { ...item, quantity: item.quantity + 1 } : item) : [...current, { ...normalizedFood, quantity: 1, restaurantId, restaurantName: restaurant.name }]
    })
    notify(`${normalizedFood.name} added to your cart`)
  }
  const addPlanToCart = (plan) => {
    if (!plan?.items?.length) return
    if (!hasActiveSession(user)) {
      notify('Please sign in to add items to your cart', 'error')
      return
    }
    if (cart.length && cart[0].restaurantId !== plan.restaurantId) {
      if (!window.confirm('Your cart has items from another restaurant. Clear it and load this group plan?')) return
    }
    const planRestaurant = { id: plan.restaurantId, restaurantId: plan.restaurantId, name: plan.restaurantName, image: plan.image || '' }
    setRestaurants((current) => current.some((restaurant) => (restaurant.id || restaurant.restaurantId) === plan.restaurantId) ? current : [...current, planRestaurant])
    setCart(plan.items.map((item) => ({ ...item, id: item.menu_item_id, veg: item.isVeg, restaurantId: plan.restaurantId, restaurantName: plan.restaurantName, scheduledSlot: plan.scheduledSlot, scheduledSlotLabel: plan.scheduledSlotLabel })))
    notify(`${plan.restaurantName} group plan loaded`)
  }
  const addExamBundleToCart = (bundle) => {
    if (!bundle?.items?.length) return
    if (!hasActiveSession(user)) {
      notify('Please sign in to add items to your cart', 'error')
      return
    }
    const restaurantId = 'instamart-exam-survival'
    if (cart.length && cart[0].restaurantId !== restaurantId) {
      if (!window.confirm('Your cart has items from another kitchen. Clear it and load this exam bundle?')) return
    }
    const bundleRestaurant = { id: restaurantId, name: 'Instamart · Exam Survival', image: '' }
    setRestaurants((current) => current.some((restaurant) => restaurant.id === restaurantId) ? current : [...current, bundleRestaurant])
    setCart(bundle.items.map((item) => ({ ...item, id: item.skuId, veg: item.isVeg, price: Number(item.price), quantity: item.quantity || 1, restaurantId, restaurantName: bundleRestaurant.name })))
    notify(`${bundle.name} loaded with FlexDrop and Relay eligibility`)
  }
  const addComboToCart = (combo) => {
    const pricedItems = (combo?.items || []).filter((item) => Number(item.price) > 0)
    if (!pricedItems.length) return { ok: false }
    if (!hasActiveSession(user)) {
      notify('Please sign in to add Study-Squad combos to your cart', 'error')
      return { ok: false, reason: 'AUTH_REQUIRED' }
    }
    const restaurantId = combo.restaurantId || 'campus-ai-combo'
    const restaurantName = combo.restaurantName || 'Campus AI Combo'
    if (cart.length && cart[0].restaurantId !== restaurantId) {
      if (!window.confirm('Your cart has items from another kitchen. Clear it and load this Study-Squad combo?')) {
        return { ok: false, reason: 'CANCELLED' }
      }
    }
    const comboRestaurant = { id: restaurantId, restaurantId, name: restaurantName, image: combo.image || '' }
    setRestaurants((current) =>
      current.some((restaurant) => (restaurant.id || restaurant.restaurantId) === restaurantId)
        ? current
        : [...current, comboRestaurant]
    )
    setCart(
      pricedItems.map((item) => ({
        ...item,
        id: item.id || item.menu_item_id,
        menu_item_id: item.menu_item_id || item.id,
        veg: item.isVeg !== false,
        isVeg: item.isVeg !== false,
        price: Number(item.price),
        quantity: Number(item.quantity || 1),
        restaurantId,
        restaurantName
      }))
    )
    notify(`${combo.title || restaurantName} added to cart · Arriving in 5 mins`)
    return { ok: true }
  }
  const updateQuantity = (id, delta) => setCart((current) => current.map((item) => item.id === id ? { ...item, quantity: item.quantity + delta } : item).filter((item) => item.quantity > 0))
  const clearCart = () => setCart([])
  const signOut = () => {
    setUser(null)
    setCart([])
    setOrders([])
    setFlexDropJoined(false)
    setMessSkipState(createSignedOutMessSkipState())
    clearPersistedAuth()
    notify('Signed out safely')
  }
  const signIn = (nextUser, token) => {
    if (token) localStorage.setItem(TOKEN_STORAGE_KEY, token)
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(nextUser))
    setUser(nextUser)
    if (hasActiveSession(nextUser)) {
      setCart(readSavedArray(CART_STORAGE_KEY))
      setOrders(readSavedArray(ORDERS_STORAGE_KEY))
      setMessSkipState(readMessSkipState(nextUser))
    } else {
      setCart([])
      setOrders([])
      setMessSkipState(createSignedOutMessSkipState())
      clearPersistedCartAndOrders()
    }
  }

  const toggleMessSkip = () => {
    if (!hasActiveSession(user)) {
      notify('Sign in with your Campus ID to unlock Mess-Skip Credits', 'error')
      return { ok: false, reason: 'AUTH_REQUIRED' }
    }
    const nextSkipped = !messSkipState.isSkippedTonight
    if (!nextSkipped && messSkipState.campusCredits < MESS_SKIP_CREDIT_VALUE) {
      notify('Cannot reverse: these Campus Credits have already been used or transferred', 'error')
      return { ok: false, reason: 'INSUFFICIENT_CREDITS' }
    }
    setMessSkipState((current) => {
      const activating = !current.isSkippedTonight
      const nextCredits = activating
        ? Number(current.campusCredits || 0) + MESS_SKIP_CREDIT_VALUE
        : Math.max(0, Number(current.campusCredits || 0) - MESS_SKIP_CREDIT_VALUE)
      const tx = {
        id: `tx-${Date.now()}`,
        type: activating ? 'credit' : 'debit',
        title: activating ? 'Dinner Mess-Skip Trade-In' : 'Mess-Skip Reversed (Before Cutoff)',
        subtitle: activating ? 'Instant Swiggy Campus Credits minted' : 'Reverted to Hostel Mess meal',
        amount: MESS_SKIP_CREDIT_VALUE,
        timestamp: new Date().toISOString()
      }
      return {
        ...current,
        isSkippedTonight: activating,
        campusCredits: nextCredits,
        applyCreditsToCart: nextCredits > 0 ? current.applyCreditsToCart : false,
        ledgerTransactions: [tx, ...current.ledgerTransactions].slice(0, 25)
      }
    })
    notify(
      nextSkipped
        ? `+₹${MESS_SKIP_CREDIT_VALUE} Swiggy Campus Credits added to your wallet`
        : `Mess-Skip reversed · ₹${MESS_SKIP_CREDIT_VALUE} returned to hostel mess`
    )
    return { ok: true, isSkippedTonight: nextSkipped }
  }

  const addSplitTab = ({ roommate, description, amount, direction = 'receive' }) => {
    if (!hasActiveSession(user)) {
      notify('Sign in with your Campus ID to log roommate splits', 'error')
      return { ok: false }
    }
    const cleanName = String(roommate || '').trim()
    const cleanDesc = String(description || '').trim() || 'Shared Campus Order'
    const numericAmount = Math.round(Number(amount || 0))
    if (!cleanName || numericAmount <= 0) {
      notify('Enter a roommate name and valid amount', 'error')
      return { ok: false }
    }
    const newTab = {
      id: `tab-${Date.now()}`,
      roommate: cleanName,
      description: cleanDesc,
      amount: numericAmount,
      direction: direction === 'pay' ? 'pay' : 'receive',
      settled: false,
      createdAt: new Date().toISOString()
    }
    setMessSkipState((current) => ({
      ...current,
      splitTabs: [newTab, ...current.splitTabs]
    }))
    notify(
      direction === 'pay'
        ? `Logged ₹${numericAmount} owed to ${cleanName}`
        : `Logged ₹${numericAmount} split with ${cleanName}`
    )
    return { ok: true, tab: newTab }
  }

  const settleSplitTab = (tabId, method = 'UPI') => {
    if (!hasActiveSession(user)) {
      notify('Sign in to settle roommate tabs', 'error')
      return { ok: false }
    }
    const target = messSkipState.splitTabs.find((tab) => tab.id === tabId)
    if (!target || target.settled) return { ok: false }
    if (method === 'CAMPUS_CREDITS' && target.direction === 'pay' && messSkipState.campusCredits < target.amount) {
      notify(`Need ₹${target.amount} Campus Credits to settle with ${target.roommate}`, 'error')
      return { ok: false }
    }
    setMessSkipState((current) => {
      const tab = current.splitTabs.find((item) => item.id === tabId)
      if (!tab || tab.settled) return current
      let nextCredits = Number(current.campusCredits || 0)
      let nextTransactions = current.ledgerTransactions
      if (method === 'CAMPUS_CREDITS') {
        if (tab.direction === 'pay') {
          nextCredits = Math.max(0, nextCredits - tab.amount)
          nextTransactions = [
            {
              id: `tx-${Date.now()}`,
              type: 'transfer',
              title: `Transferred to ${tab.roommate}`,
              subtitle: `Settled "${tab.description}" via Campus Credits`,
              amount: tab.amount,
              timestamp: new Date().toISOString()
            },
            ...nextTransactions
          ].slice(0, 25)
        } else {
          nextCredits += tab.amount
          nextTransactions = [
            {
              id: `tx-${Date.now()}`,
              type: 'credit',
              title: `Received from ${tab.roommate}`,
              subtitle: `Settled "${tab.description}" in Campus Credits`,
              amount: tab.amount,
              timestamp: new Date().toISOString()
            },
            ...nextTransactions
          ].slice(0, 25)
        }
      }
      return {
        ...current,
        campusCredits: nextCredits,
        splitTabs: current.splitTabs.map((item) =>
          item.id === tabId
            ? { ...item, settled: true, settledVia: method, settledAt: new Date().toISOString() }
            : item
        ),
        ledgerTransactions: nextTransactions
      }
    })
    notify(
      method === 'CAMPUS_CREDITS'
        ? `Settled ₹${target.amount} with ${target.roommate} using Campus Credits`
        : `Marked ₹${target.amount} with ${target.roommate} settled via UPI`
    )
    return { ok: true }
  }

  const applyCampusCreditsToCart = (enabled) => {
    if (!hasActiveSession(user)) return
    setMessSkipState((current) => ({
      ...current,
      applyCreditsToCart: Boolean(enabled) && Number(current.campusCredits || 0) > 0
    }))
  }

  const claimPoolReward = (amount = 25) => {
    setSwiggyCashBalance((prev) => {
      const next = prev + Number(amount || 25)
      localStorage.setItem('crumbly_swiggy_cash', String(next))
      return next
    })
  }

  const selectPoolOption = (option) => {
    setSelectedPoolOption(option)
  }

  const claimPoolAsPicker = async (poolId) => {
    const pickerName = user?.name || 'You (Primary Picker)'
    try {
      await fetch(`/api/pools/${encodeURIComponent(poolId)}/claim-picker`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pickerName })
      })
    } catch {
      // local fallback
    }
    setAvailablePools((prev) =>
      prev.map((p) => (p.poolId === poolId ? { ...p, pickerName, status: 'PICKER_CLAIMED' } : p))
    )
    notify(`Claimed door pickup for ${poolId} · Earn ₹25 Swiggy Cash on mate verification`)
  }

  const loadGroupPlan = async (constraints) => {
    setGroupPlanLoading(true)
    try {
      const data = await api.createGroupPlan(constraints)
      recordTelemetry(data)
      setGroupPlan(data)
      setCampusAddress({ addressId: data.addressId, label: data.addressLabel, degraded: data.degraded })
      return data
    } finally {
      setGroupPlanLoading(false)
    }
  }
  const refreshFlexDrop = async (query = '') => {
    const effectiveQuery = query || (guardCustodyRouting ? '?hasOpenPool=false' : '')
    const data = await api.getPool(effectiveQuery)
    recordTelemetry(data)
    setFlexDrop({ ...(data.pool || data.hostelPoolState), loadedAt: Date.now() })
    setCampusAddress({ addressId: data.addressId, label: data.addressLabel, degraded: data.degraded })
    if (Array.isArray(data.pools) && data.pools.length) setAvailablePools(data.pools)
    return data
  }
  const setDeliveryRouting = async (useGuardCustody) => {
    const nextGuardMode = Boolean(useGuardCustody)
    setGuardCustodyRouting(nextGuardMode)
    try {
      return await refreshFlexDrop(nextGuardMode ? '?hasOpenPool=false' : '?hasOpenPool=true')
    } catch (error) {
      notify('Could not refresh campus delivery routing', 'error')
      throw error
    }
  }
  const joinFlexDropPool = async (people = 1) => {
    setGuardCustodyRouting(false)
    const data = await api.joinPool({ participantId: user?.id || 'guest-campus', displayName: user?.name || 'Campus group', people, hasOpenPool: true })
    recordTelemetry(data)
    setFlexDrop({ ...data.pool, loadedAt: Date.now() })
    setFlexDropJoined(true)
    setCampusAddress({ addressId: data.addressId, label: data.addressLabel, degraded: data.degraded })
    notify('You joined the next hostel gate batch')
    return data
  }

  const verifySecurityCollection = async (orderId, collectionOtp) => {
    const data = await api.relayAction({ action: 'VERIFY_SECURITY_COLLECTION', orderId, collectionOtp, hasOpenPool: false })
    const collected = data.order || data.custodyOrders?.find((item) => item.orderId === orderId)
    if (collected) setOrders((current) => current.map((order) => order.id === orderId || order.securityCustody?.orderId === orderId ? { ...order, status: 'COLLECTED_FROM_GUARD', securityCustody: { ...order.securityCustody, ...collected, status: 'COLLECTED_FROM_GUARD', collectionVerified: true } } : order))
    notify('Order collected from Main Gate security')
    return data
  }

  const verifyNeighborPoolOrder = async (relayOrderId, recipientPin) => {
    const data = await api.verifyNeighborPoolOrder({ relayOrderId, recipientPin, runner: { runnerId: user?.id || 'campus-runner', collegeEmail: user?.email || 'runner@college.edu', collegeEmailVerified: true, completedOrdersCount: 3 } })
    const reward = Number(data.wallet?.balance || 0)
    if (data.wallet && reward >= swiggyCashBalance) {
      setSwiggyCashBalance(reward)
      localStorage.setItem('crumbly_swiggy_cash', String(reward))
    } else if (!data.alreadyDelivered) claimPoolReward(25)
    notify(data.alreadyDelivered ? 'Neighbor OTP already verified' : '+₹25 Swiggy Cash credited for neighbor delivery')
    return data
  }

  const addItemsToOrder = (orderId, menuItem, quantity = 1) => {
    let result = { ok: false, message: 'This pool order is no longer editable.' }
    setOrders((current) => current.map((order) => {
      if (order.id !== orderId || order.status !== 'POOL_OPEN_EDITABLE' || !order.flexDropPool?.isPooled || Date.now() >= Number(order.flexDropPool.poolClosesAt)) return order
      const item = normalizeOrderItem({ ...menuItem, quantity })
      if (item.menu_item_id && order.items.some((existing) => existing.menu_item_id && existing.menu_item_id !== item.menu_item_id && existing.restaurantId && existing.restaurantId !== order.restaurantId)) return order
      const items = order.items.some((existing) => existing.menu_item_id === item.menu_item_id)
        ? order.items.map((existing) => existing.menu_item_id === item.menu_item_id ? { ...existing, quantity: existing.quantity + item.quantity } : existing)
        : [...order.items, item]
      const itemsSubtotal = items.reduce((sum, currentItem) => sum + currentItem.price * currentItem.quantity, 0)
      const packagingCharge = 15
      const platformFee = 6
      const taxes = Math.round(itemsSubtotal * 0.05)
      const deliveryFee = 0
      const totalPayable = itemsSubtotal + packagingCharge + platformFee + taxes + deliveryFee
      if (totalPayable > 1000) { result = { ok: false, message: 'Food MCP cart ceiling is ₹1,000. Remove an item before adding more.' }; return order }
      const participants = Math.max(1, Number(order.flexDropPool.participantsCount || 1))
      result = { ok: true, message: `${item.name} added to ${order.flexDropPool.poolId}` }
      return { ...order, items, total: totalPayable, billing: { ...order.billing, itemsSubtotal, packagingCharge, platformFee, gstEstimate: taxes, deliveryFee, totalPayable, perPersonUpiSplit: Math.ceil(totalPayable / participants) } }
    }))
    if (result.ok) notify(result.message)
    return result
  }

  const placeOrder = async ({ address, paymentMethod, coupon }) => {
    const creditsApplied = campusCreditDiscount
    const finalTotal = payableTotal
    const finalizeMessCredits = () => {
      if (creditsApplied > 0 && hasActiveSession(user)) {
        setMessSkipState((current) => ({
          ...current,
          campusCredits: Math.max(0, Number(current.campusCredits || 0) - creditsApplied),
          applyCreditsToCart: false,
          ledgerTransactions: [
            {
              id: `tx-${Date.now()}`,
              type: 'debit',
              title: 'Checkout Credit Redemption',
              subtitle: `Applied to ${cart[0]?.restaurantName || 'Campus order'}`,
              amount: creditsApplied,
              timestamp: new Date().toISOString()
            },
            ...current.ledgerTransactions
          ].slice(0, 25)
        }))
      }
    }
    const poolInfo = hasOpenPool
      ? { isPooled: true, poolId: flexDrop?.poolId, hostelBlock: flexDrop?.hostelBlock || 'Hostel Block B', participantsCount: flexDrop?.participantsCount || 1, targetCapacity: flexDrop?.targetCapacity || 3, poolClosesAt: flexDrop?.poolClosesAt }
      : { isPooled: false }
    const payload = { restaurantId: cart[0]?.restaurantId, restaurantName: cart[0]?.restaurantName, items: cart, address, paymentMethod, coupon, scheduledSlot: cart[0]?.scheduledSlot || 'NOW', billing: { itemsSubtotal: subtotal, packagingCharge, platformFee, gstEstimate: taxes, deliveryFee, campusCreditDiscount: creditsApplied, totalPayable: finalTotal }, total: finalTotal, pool: poolInfo }
    try {
      const confirmation = await api.confirmCampusOrder({ restaurantId: payload.restaurantId, restaurantName: payload.restaurantName, items: payload.items, totalPayable: payload.billing.totalPayable, campusCreditDiscount: creditsApplied, hasOpenPool, flexDropActive: flexDropJoined, scheduledSlot: payload.scheduledSlot, userConfirmed: 'EXPLICIT_USER_CONFIRM' })
      const order = toUnifiedOrder({ ...(confirmation.confirmationReceipt || {}), eta: confirmation.eta ?? confirmation.confirmationReceipt?.eta ?? 5, confirmationReceipt: confirmation.confirmationReceipt, deliveryMode: confirmation.deliveryMode, securityCustody: confirmation.securityCustody, degraded: confirmation.degraded }, { ...payload, pool: confirmation.confirmationReceipt?.hostelPool, securityCustody: confirmation.securityCustody })
      setOrders((current) => [order, ...current])
      finalizeMessCredits()
      clearCart()
      openOrdersDrawer()
      return order
    } catch {
      const localSecurityCustody = hasOpenPool ? null : { orderId: `LOCAL-${Date.now()}`, orderReference: `LOCAL-${Date.now().toString().slice(-6)}`, custodyType: 'SECURITY_GUARD', status: 'AT_GATE_WITH_SECURITY_GUARD', gateName: 'Main Gate #2 Security Cabin', guardName: 'Ramesh Kumar (Gate Duty)', rackSlot: 'Main Gate #2 • Rack B-2', collectionOtp: '4829', collectionVerified: false, recipientName: 'You', roomNumber: 'Hostel Block B room' }
      const localOrder = toUnifiedOrder({ eta: 5, deliveryMode: hasOpenPool ? 'POOL_RELAY' : 'SECURITY_GUARD', securityCustody: localSecurityCustody, degraded: true }, { ...payload, securityCustody: localSecurityCustody })
      setOrders((current) => [localOrder, ...current])
      finalizeMessCredits()
      clearCart()
      openOrdersDrawer()
      return localOrder
    }
  }

  const value = useMemo(() => ({ restaurants, cart, location, setLocation, user, signIn, signOut, orders, ordersOpen, openOrdersDrawer, closeOrdersDrawer, toast, notify, addToCart, addPlanToCart, addExamBundleToCart, addComboToCart, addItemsToOrder, verifySecurityCollection, verifyNeighborPoolOrder, updateQuantity, clearCart, cartRestaurant, subtotal, packagingCharge, deliveryFee, platformFee, taxes, total, campusCreditDiscount, payableTotal, messSkipState, swiggyCashBalance, claimPoolReward, availablePools, selectedPoolOption, selectPoolOption, claimPoolAsPicker, toggleMessSkip, addSplitTab, settleSplitTab, applyCampusCreditsToCart, placeOrder, campusAddress, groupPlan, groupPlanLoading, loadGroupPlan, flexDrop, hasOpenPool, guardCustodyRouting, setDeliveryRouting, flexDropJoined, refreshFlexDrop, joinFlexDropPool }), [restaurants, cart, location, user, orders, ordersOpen, toast, cartRestaurant, subtotal, packagingCharge, deliveryFee, platformFee, taxes, total, campusCreditDiscount, payableTotal, messSkipState, swiggyCashBalance, availablePools, selectedPoolOption, campusAddress, groupPlan, groupPlanLoading, flexDrop, hasOpenPool, guardCustodyRouting, flexDropJoined, recordTelemetry])
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export const useStore = () => useContext(StoreContext)

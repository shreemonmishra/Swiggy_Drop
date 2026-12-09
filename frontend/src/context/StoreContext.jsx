import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { api } from '../services/api'
import { restaurants as seedRestaurants } from '../data/catalogue'
import { useOpsTelemetry } from './OpsTelemetryContext'

const StoreContext = createContext(null)
const FLEXDROP_WINDOW_MS = 15 * 60 * 1000

function seedOrders() {
  const now = Date.now()
  return [
    {
      id: 'seed-flexdrop-active',
      orderReference: 'SWG-CAMPUS-849201',
      restaurantId: 'sim-lunchbox',
      restaurantName: 'LunchBox - Meals & Thalis',
      items: [
        { id: 'sim-lunchbox-1', menu_item_id: 'sim-lunchbox-1', name: 'Rajma Rice Meal', price: 149, quantity: 1, isVeg: true, veg: true },
        { id: 'sim-lunchbox-7', menu_item_id: 'sim-lunchbox-7', name: 'Boondi Raita', price: 79, quantity: 1, isVeg: true, veg: true }
      ],
      billing: { totalPayable: 239, perPersonUpiSplit: 60, deliveryFee: 0 },
      total: 239,
      status: 'POOL_OPEN_EDITABLE',
      createdAt: new Date(now - 4 * 60 * 1000).toISOString(),
      eta: 26,
      flexDropPool: {
        isPooled: true,
        poolId: 'POOL-HB-042',
        hostelBlock: 'Hostel Block B',
        poolClosesAt: now + 11 * 60 * 1000,
        participantsCount: 4,
        targetCapacity: 6,
        members: ['You', 'Aarav · B-204', 'Meera · B-311', 'Kabir · B-402']
      }
    },
    {
      id: 'seed-delivered-1',
      orderReference: 'SWG-CAMPUS-842118',
      restaurantId: 'sim-southtiffin',
      restaurantName: 'South Indian Tiffin Express',
      items: [{ id: 'sim-southtiffin-1', menu_item_id: 'sim-southtiffin-1', name: 'Masala Dosa', price: 129, quantity: 1, isVeg: true, veg: true }],
      billing: { totalPayable: 158, perPersonUpiSplit: 158, deliveryFee: 29 },
      total: 158,
      status: 'DELIVERED',
      createdAt: new Date(now - 3 * 24 * 60 * 60 * 1000).toISOString(),
      eta: 0,
      flexDropPool: { isPooled: false, members: [] }
    }
  ]
}

function readSavedOrders() {
  try {
    const saved = JSON.parse(localStorage.getItem('crumbly_orders') || 'null')
    return Array.isArray(saved) && saved.length ? saved : seedOrders()
  } catch {
    return seedOrders()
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
    status: isSecurityCustody ? (securityCustody?.status || 'SECURITY_GUARD_CUSTODY') : 'POOL_OPEN_EDITABLE',
    createdAt: rawOrder.createdAt || new Date().toISOString(),
    eta: rawOrder.eta || 35,
    deliveryMode: isSecurityCustody ? 'SECURITY_GUARD' : 'POOL_RELAY',
    securityCustody: isSecurityCustody ? securityCustody : null,
    flexDropPool: { isPooled: !isSecurityCustody, poolId: `POOL-${Date.now().toString(36).toUpperCase()}`, hostelBlock: poolInfo.hostelBlock || 'Hostel Block B', poolClosesAt, participantsCount: Number(poolInfo.participantsCount || 1), targetCapacity: Number(poolInfo.targetCapacity || 6), members: ['You'] }
  }
}

export function StoreProvider({ children }) {
  const [restaurants, setRestaurants] = useState(seedRestaurants)
  const [cart, setCart] = useState(() => JSON.parse(localStorage.getItem('crumbly_cart') || '[]'))
  const [location, setLocation] = useState(() => localStorage.getItem('crumbly_location') || 'Indiranagar, Bengaluru')
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('crumbly_user') || 'null'))
  const [orders, setOrders] = useState(readSavedOrders)
  const [ordersOpen, setOrdersOpen] = useState(false)
  const [toast, setToast] = useState(null)
  const [campusAddress, setCampusAddress] = useState(null)
  const [groupPlan, setGroupPlan] = useState(null)
  const [groupPlanLoading, setGroupPlanLoading] = useState(false)
  const [flexDrop, setFlexDrop] = useState(null)
  const [flexDropJoined, setFlexDropJoined] = useState(false)
  const { recordTelemetry } = useOpsTelemetry()

  useEffect(() => {
    api.getRestaurants().then((data) => data.restaurants?.length && setRestaurants(data.restaurants)).catch(() => {})
    api.getFlexDrop().then((data) => { recordTelemetry(data); setFlexDrop({ ...data.pool, loadedAt: Date.now() }); setCampusAddress({ addressId: data.addressId, label: data.addressLabel, degraded: data.degraded }) }).catch(() => {})
  }, [])
  useEffect(() => localStorage.setItem('crumbly_cart', JSON.stringify(cart)), [cart])
  useEffect(() => localStorage.setItem('crumbly_location', location), [location])
  useEffect(() => localStorage.setItem('crumbly_orders', JSON.stringify(orders)), [orders])
  useEffect(() => { if (toast) { const timer = setTimeout(() => setToast(null), 2800); return () => clearTimeout(timer) } }, [toast])
  useEffect(() => {
    const timer = setInterval(() => {
      setOrders((current) => {
        const now = Date.now()
        let changed = false
        const next = current.map((order) => {
          if (!order.flexDropPool?.isPooled || order.status === 'DELIVERED' || order.status === 'SECURITY_GUARD_CUSTODY' || order.status === 'COLLECTED') return order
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
  const hasOpenPool = flexDrop?.hasOpenPool === true
  const deliveryFee = subtotal === 0 || hasOpenPool || flexDropJoined || subtotal > 599 ? 0 : 35
  const packagingCharge = subtotal === 0 ? 0 : 15
  const platformFee = subtotal === 0 ? 0 : 6
  const taxes = Math.round(subtotal * 0.05)
  const total = subtotal + packagingCharge + deliveryFee + platformFee + taxes

  const addToCart = (food, restaurant) => {
    if (cart.length && cart[0].restaurantId !== restaurant.id) {
      if (!window.confirm('Your cart has items from another restaurant. Clear it and add this item?')) return
      setCart([])
    }
    setCart((current) => {
      const existing = current.find((item) => item.id === food.id)
      return existing ? current.map((item) => item.id === food.id ? { ...item, quantity: item.quantity + 1 } : item) : [...current, { ...food, quantity: 1, restaurantId: restaurant.id, restaurantName: restaurant.name }]
    })
    notify(`${food.name} added to your cart`)
  }
  const addPlanToCart = (plan) => {
    if (!plan?.items?.length) return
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
    const restaurantId = 'instamart-exam-survival'
    if (cart.length && cart[0].restaurantId !== restaurantId) {
      if (!window.confirm('Your cart has items from another kitchen. Clear it and load this exam bundle?')) return
    }
    const bundleRestaurant = { id: restaurantId, name: 'Instamart · Exam Survival', image: '' }
    setRestaurants((current) => current.some((restaurant) => restaurant.id === restaurantId) ? current : [...current, bundleRestaurant])
    setCart(bundle.items.map((item) => ({ ...item, id: item.skuId, veg: item.isVeg, price: Number(item.price), quantity: item.quantity || 1, restaurantId, restaurantName: bundleRestaurant.name })))
    notify(`${bundle.name} loaded with FlexDrop and Relay eligibility`)
  }
  const updateQuantity = (id, delta) => setCart((current) => current.map((item) => item.id === id ? { ...item, quantity: item.quantity + delta } : item).filter((item) => item.quantity > 0))
  const clearCart = () => setCart([])
  const signOut = () => { setUser(null); localStorage.removeItem('crumbly_user'); localStorage.removeItem('crumbly_token'); notify('Signed out safely') }
  const signIn = (nextUser, token) => { setUser(nextUser); if (token) localStorage.setItem('crumbly_token', token); localStorage.setItem('crumbly_user', JSON.stringify(nextUser)) }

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
  const refreshFlexDrop = async () => {
    const data = await api.getFlexDrop()
    recordTelemetry(data)
    setFlexDrop({ ...data.pool, loadedAt: Date.now() })
    setCampusAddress({ addressId: data.addressId, label: data.addressLabel, degraded: data.degraded })
    return data
  }
  const joinFlexDropPool = async (people = 1) => {
    const data = await api.joinFlexDrop({ participantId: user?.id || localStorage.getItem('crumbly_guest_id') || 'guest-campus', displayName: user?.name || 'Campus group', people })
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
    if (collected) setOrders((current) => current.map((order) => order.id === orderId || order.securityCustody?.orderId === orderId ? { ...order, status: 'COLLECTED', securityCustody: { ...order.securityCustody, ...collected, status: 'COLLECTED', collectionVerified: true } } : order))
    notify('Order collected from Main Gate security')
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
    const payload = { restaurantId: cart[0]?.restaurantId, restaurantName: cart[0]?.restaurantName, items: cart, address, paymentMethod, coupon, scheduledSlot: cart[0]?.scheduledSlot || 'NOW', billing: { itemsSubtotal: subtotal, packagingCharge, platformFee, gstEstimate: taxes, deliveryFee, totalPayable: total }, total }
    try {
      const confirmation = await api.confirmCampusOrder({ restaurantId: payload.restaurantId, restaurantName: payload.restaurantName, items: payload.items, totalPayable: payload.billing.totalPayable, hasOpenPool, flexDropActive: flexDropJoined, scheduledSlot: payload.scheduledSlot, userConfirmed: 'EXPLICIT_USER_CONFIRM' })
      const order = toUnifiedOrder({ ...(confirmation.confirmationReceipt || {}), confirmationReceipt: confirmation.confirmationReceipt, deliveryMode: confirmation.deliveryMode, securityCustody: confirmation.securityCustody, degraded: confirmation.degraded }, { ...payload, pool: confirmation.confirmationReceipt?.hostelPool, securityCustody: confirmation.securityCustody })
      setOrders((current) => [order, ...current])
      clearCart()
      openOrdersDrawer()
      return order
    } catch {
      const localSecurityCustody = hasOpenPool ? null : { orderId: `LOCAL-${Date.now()}`, orderReference: `LOCAL-${Date.now().toString().slice(-6)}`, custodyType: 'SECURITY_GUARD', status: 'SECURITY_GUARD_CUSTODY', gateName: 'Main Gate #2 Security Cabin', guardName: 'Ramesh Kumar (Gate Duty)', rackSlot: 'Main Gate #2 • Rack B-2', collectionOtp: '4829', collectionVerified: false, recipientName: 'You', roomNumber: 'Hostel Block B room' }
      const localOrder = toUnifiedOrder({ deliveryMode: hasOpenPool ? 'POOL_RELAY' : 'SECURITY_GUARD', securityCustody: localSecurityCustody, degraded: true }, { ...payload, securityCustody: localSecurityCustody })
      setOrders((current) => [localOrder, ...current])
      clearCart()
      openOrdersDrawer()
      return localOrder
    }
  }

  const value = useMemo(() => ({ restaurants, cart, location, setLocation, user, signIn, signOut, orders, ordersOpen, openOrdersDrawer, closeOrdersDrawer, toast, notify, addToCart, addPlanToCart, addExamBundleToCart, addItemsToOrder, verifySecurityCollection, updateQuantity, clearCart, cartRestaurant, subtotal, packagingCharge, deliveryFee, platformFee, taxes, total, placeOrder, campusAddress, groupPlan, groupPlanLoading, loadGroupPlan, flexDrop, hasOpenPool, flexDropJoined, refreshFlexDrop, joinFlexDropPool }), [restaurants, cart, location, user, orders, ordersOpen, toast, cartRestaurant, subtotal, packagingCharge, deliveryFee, platformFee, taxes, total, campusAddress, groupPlan, groupPlanLoading, flexDrop, hasOpenPool, flexDropJoined, recordTelemetry])
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export const useStore = () => useContext(StoreContext)

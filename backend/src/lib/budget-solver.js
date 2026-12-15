import { normalizeScheduledSlot, scheduledSlotLabel } from './pool-relay-engine.js'

function asNumber(value) {
  const number = Number(value)
  return Number.isFinite(number) ? number : 0
}

function isVegItem(item) {
  return item.isVeg === true || item.veg === true || item.is_veg === true
}

export function flattenMenuItems(rawMenu) {
  const output = []
  const seen = new Set()
  const visit = (node) => {
    if (!node) return
    if (Array.isArray(node)) { node.forEach(visit); return }
    if (typeof node !== 'object') return
    const id = node.menu_item_id || node.menuItemId || node.id
    const name = node.name || node.itemName
    const price = node.price ?? node.finalPrice ?? node.offerPrice
    if (id && name && Number.isFinite(Number(price))) {
      const normalizedId = String(id)
      if (!seen.has(normalizedId)) {
        seen.add(normalizedId)
        output.push({
          menu_item_id: normalizedId,
          name: String(name),
          price: asNumber(price),
          isVeg: isVegItem(node),
          description: node.description || '',
          category: node.category || node.categoryName || '',
          image: node.image || node.imageUrl || ''
        })
      }
      return
    }
    if (node.items) visit(node.items)
    if (node.menu_items) visit(node.menu_items)
    if (node.menuItems) visit(node.menuItems)
    if (node.categories) visit(node.categories)
    if (node.subcategories) visit(node.subcategories)
    if (node.menu) visit(node.menu)
  }
  visit(rawMenu)
  return output
}

function optionSets(items, count) {
  if (count === 0) return [[]]
  const candidates = items.slice(0, 4)
  const sets = []
  const addSet = (selection) => {
    const quantities = new Map()
    selection.forEach((item) => quantities.set(item.menu_item_id, (quantities.get(item.menu_item_id) || 0) + 1))
    sets.push([...quantities.entries()].map(([menu_item_id, quantity]) => ({ menu_item_id, quantity })))
  }
  addSet(Array.from({ length: count }, () => candidates[0]))
  candidates.slice(1).forEach((item) => {
    addSet([...Array.from({ length: count - 1 }, () => candidates[0]), item])
    addSet(Array.from({ length: count }, () => item))
  })
  return sets
}

function isMealItem(item) {
  const label = `${item.category || ''} ${item.name || ''}`.toLowerCase()
  return !/(dessert|sweet|gulab jamun|ice cream|beverage|drink|coffee|juice)/.test(label)
}

function materialize(selection, itemsById) {
  return selection.map(({ menu_item_id, quantity }) => {
    const item = itemsById.get(menu_item_id)
    return { ...item, quantity }
  })
}

export function buildGroupCombos(restaurantsWithMenus, options = {}) {
  const headcount = Math.max(1, Math.floor(asNumber(options.headcount)))
  const vegCount = Math.max(0, Math.floor(asNumber(options.vegCount)))
  const nonVegCount = Math.max(0, Math.floor(asNumber(options.nonVegCount)))
  const maxBudget = Math.min(1000, Math.max(0, asNumber(options.maxBudget)))
  const flexDropActive = options.flexDropActive === true
  const scheduledSlot = normalizeScheduledSlot(options.scheduledSlot)
  const scheduledSlotLabelText = scheduledSlotLabel(scheduledSlot)
  if (vegCount + nonVegCount !== headcount || maxBudget <= 0) return []

  const plans = []
  for (const restaurant of restaurantsWithMenus || []) {
    if (String(restaurant.availabilityStatus || restaurant.status || 'OPEN').toUpperCase() !== 'OPEN') continue
    const items = flattenMenuItems(restaurant.menu || restaurant.items || restaurant)
      .filter((item) => item.price > 0 && isMealItem(item))
      .sort((a, b) => a.price - b.price || a.menu_item_id.localeCompare(b.menu_item_id))
    const vegItems = items.filter((item) => item.isVeg)
    const nonVegItems = items.filter((item) => !item.isVeg)
    if (vegItems.length < (vegCount ? 1 : 0) || nonVegItems.length < (nonVegCount ? 1 : 0)) continue

    const vegOptions = optionSets(vegItems, vegCount)
    const nonVegOptions = optionSets(nonVegItems, nonVegCount)
    const itemMap = new Map(items.map((item) => [item.menu_item_id, item]))
    let best
    for (const vegSelection of vegOptions) {
      for (const nonVegSelection of nonVegOptions) {
        const selections = materialize([...vegSelection, ...nonVegSelection], itemMap)
        const itemsSubtotal = selections.reduce((sum, item) => sum + item.price * item.quantity, 0)
        const gstEstimate = Math.round(itemsSubtotal * 0.05)
        const packagingCharge = 15
        const deliveryFee = flexDropActive ? 0 : 35
        const platformFee = 6
        const totalPayable = itemsSubtotal + packagingCharge + gstEstimate + deliveryFee + platformFee
        if (totalPayable > maxBudget || totalPayable > 1000) continue
        const distinctItems = selections.length
        const candidate = {
          restaurantId: restaurant.restaurantId || restaurant.id,
          restaurantName: restaurant.name,
          restaurantRating: asNumber(restaurant.rating),
          deliveryTime: restaurant.deliveryTime || restaurant.sla || null,
          cuisines: restaurant.cuisines || [],
          items: selections,
          itemsSubtotal,
          packagingCharge,
          gstEstimate,
          platformFee,
          deliveryFee,
          billing: { itemsSubtotal, packagingCharge, platformFee, gstEstimate, deliveryFee, totalPayable },
          flexDropSaved: flexDropActive ? 35 : 0,
          totalPayable,
          perPersonUpiSplit: Math.ceil(totalPayable / headcount),
          remainingBudget: maxBudget - totalPayable,
          headcount,
          vegCount,
          nonVegCount,
          flexDropActive,
          scheduledSlot,
          scheduledSlotLabel: scheduledSlotLabelText,
          distinctItems
        }
        if (!best || candidate.totalPayable < best.totalPayable || (candidate.totalPayable === best.totalPayable && candidate.distinctItems > best.distinctItems)) best = candidate
      }
    }
    if (best) plans.push(best)
  }
  return plans
    .sort((a, b) => a.totalPayable - b.totalPayable || b.restaurantRating - a.restaurantRating || a.restaurantName.localeCompare(b.restaurantName))
    .slice(0, 3)
    .map((plan, index) => ({ ...plan, rank: index + 1 }))
}

import { Router } from 'express'
import { callFoodMCP, callSwiggyMCP, mapWithConcurrency, resolveHostelAddress } from '../lib/mcp-client.js'
import { buildGroupCombos, flattenMenuItems } from '../lib/budget-solver.js'

const router = Router()

const DINEOUT_PERKS = [
  {
    id: 'dineout-koramangala-chill',
    name: 'Dineout Squad Pass · 25% Off Table Bill (Campus Hangout)',
    venue: 'Social & Courtyard Commons, Koramangala',
    vertical: 'DINEOUT',
    price: 0,
    isVeg: true,
    note: 'Instant ₹0 table reservation · valid for 2–8 students'
  },
  {
    id: 'dineout-indiranagar-bday',
    name: 'Dineout Celebration Deal · Complimentary Dessert Platter',
    venue: '100ft Road Rooftop Kitchen, Indiranagar',
    vertical: 'DINEOUT',
    price: 0,
    isVeg: true,
    note: 'Book via Swiggy Dineout · 20% off group bill'
  }
]

function clampInt(value, min, max, fallback) {
  const num = Math.floor(Number(value))
  if (!Number.isFinite(num)) return fallback
  return Math.min(max, Math.max(min, num))
}

function detectIntent(prompt = '', explicitHeadcount, explicitBudget, explicitDiet) {
  const text = String(prompt || '').toLowerCase()

  let headcount = clampInt(explicitHeadcount, 1, 8, 0)
  if (!headcount) {
    const squadMatch = text.match(/\b(\d+)\s*(friends|people|squad|persons|pax|students|roommates|mates)\b/)
    if (squadMatch) headcount = clampInt(squadMatch[1], 1, 8, 4)
    else if (/\bsolo\b|\bmyself\b|\b1\s*person\b/.test(text)) headcount = 1
    else headcount = 4
  }

  let maxBudget = clampInt(explicitBudget, 100, 2500, 0)
  if (!maxBudget) {
    const budgetMatch = text.match(/(?:under|below|within|budget|₹|rs\.?)\s*(\d{3,4})/)
    maxBudget = budgetMatch ? clampInt(budgetMatch[1], 100, 2500, 450) : 450
  }

  let dietaryPref = explicitDiet || 'mixed'
  if (!explicitDiet) {
    if (/\bpure\s*veg\b|\bveg\s*only\b|\bvegetarian\b/.test(text) && !/non[\s-]*veg/.test(text)) {
      dietaryPref = 'veg'
    } else if (/\bnon[\s-]*veg\b/.test(text)) {
      dietaryPref = 'non-veg'
    }
  }

  let vibe = 'squad_feast'
  let searchQuery = ''
  let imQuery = 'coffee'

  if (/\b(exam|all-nighter|grind|2\s*am|study|caffeine|coffee|red\s*bull|maggi)\b/.test(text)) {
    vibe = 'exam_grind'
    searchQuery = ''
    imQuery = 'night'
  } else if (/\b(birthday|bday|cake|wing|party|celebration)\b/.test(text)) {
    vibe = 'hostel_birthday'
    searchQuery = ''
    imQuery = ''
  } else if (/\b(dineout|table|off-campus|chill|hangout|cafe)\b/.test(text)) {
    vibe = 'dineout_chill'
    searchQuery = ''
    imQuery = ''
  } else if (/\b(solo|treat|dosa|biryani|pizza|burger)\b/.test(text)) {
    vibe = 'solo_treat'
    imQuery = ''
  }

  return { vibe, headcount, maxBudget, dietaryPref, searchQuery, imQuery }
}

function pickInstamartAddons(products, { vibe, remainingBudget, dietaryPref, headcount }) {
  const inStock = (products || []).filter((p) => {
    if (!p.inStock) return false
    if (dietaryPref === 'veg' && p.isVeg === false) return false
    return Number(p.price) > 0 && Number(p.price) <= remainingBudget
  })

  if (!inStock.length) return []

  const preferredOrder =
    vibe === 'exam_grind'
      ? ['sku-sleepy-owl', 'sku-sting', 'sku-maggi-4', 'sku-coffee', 'sku-yoga-bar', 'sku-lays']
      : vibe === 'hostel_birthday'
      ? ['sku-popcorn', 'sku-lays', 'sku-sting', 'sku-sleepy-owl', 'sku-maggi-4']
      : ['sku-lays', 'sku-popcorn', 'sku-sting', 'sku-yoga-bar', 'sku-yippee']

  const sorted = [...inStock].sort((a, b) => {
    const ai = preferredOrder.indexOf(a.skuId)
    const bi = preferredOrder.indexOf(b.skuId)
    if (ai !== -1 && bi !== -1) return ai - bi
    if (ai !== -1) return -1
    if (bi !== -1) return 1
    return a.price - b.price
  })

  const chosen = []
  let spent = 0
  const maxAddons = headcount >= 4 ? 2 : 1

  for (const prod of sorted) {
    if (chosen.length >= maxAddons) break
    if (spent + prod.price <= remainingBudget) {
      chosen.push({
        id: prod.skuId,
        menu_item_id: prod.skuId,
        name: prod.name,
        price: Number(prod.price),
        quantity: 1,
        isVeg: prod.isVeg !== false,
        vertical: 'INSTAMART',
        category: prod.category,
        weight: prod.weight
      })
      spent += Number(prod.price)
    }
  }
  return chosen
}

function buildFallbackMealCombo(restaurantsWithMenus, imProducts, { headcount, maxBudget, dietaryPref, vibe }) {
  const combos = []
  for (const rest of restaurantsWithMenus.slice(0, 5)) {
    const items = flattenMenuItems(rest.menu || rest.items || rest)
      .filter((item) => item.price > 0 && (dietaryPref !== 'veg' || item.isVeg))
      .sort((a, b) => a.price - b.price)

    if (!items.length) continue
    const selectedFood = []
    let foodSpend = 0
    const imTargetReserve = maxBudget >= 250 ? 60 : 20
    const foodCap = Math.max(items[0].price, maxBudget - imTargetReserve)

    for (const item of items) {
      if (foodSpend + item.price <= foodCap && selectedFood.length < Math.min(4, headcount + 1)) {
        selectedFood.push({
          id: item.menu_item_id,
          menu_item_id: item.menu_item_id,
          name: item.name,
          price: Number(item.price),
          quantity: 1,
          isVeg: item.isVeg,
          vertical: 'FOOD',
          restaurantId: rest.restaurantId || rest.id,
          restaurantName: rest.name
        })
        foodSpend += Number(item.price)
      }
    }

    if (!selectedFood.length && items[0].price <= maxBudget) {
      selectedFood.push({
        id: items[0].menu_item_id,
        menu_item_id: items[0].menu_item_id,
        name: items[0].name,
        price: Number(items[0].price),
        quantity: 1,
        isVeg: items[0].isVeg,
        vertical: 'FOOD',
        restaurantId: rest.restaurantId || rest.id,
        restaurantName: rest.name
      })
      foodSpend = Number(items[0].price)
    }

    if (!selectedFood.length) continue

    const remainingForIm = Math.max(0, maxBudget - foodSpend)
    const imAddons = pickInstamartAddons(imProducts, {
      vibe,
      remainingBudget: remainingForIm,
      dietaryPref,
      headcount
    })
    const imSpend = imAddons.reduce((s, a) => s + a.price * a.quantity, 0)
    const totalCost = foodSpend + imSpend
    if (totalCost > maxBudget) continue

    const comboItems = [...selectedFood, ...imAddons]
    if (vibe === 'dineout_chill' || vibe === 'hostel_birthday') {
      const perk = vibe === 'hostel_birthday' ? DINEOUT_PERKS[1] : DINEOUT_PERKS[0]
      comboItems.push({ ...perk, quantity: 1 })
    }

    const perPersonCost = Math.ceil(totalCost / headcount)
    const deliverySaved = 35
    const bundleSavings = deliverySaved + Math.round(totalCost * 0.1)

    combos.push({
      comboId: `combo-${rest.restaurantId || rest.id}-${combos.length + 1}`,
      title:
        vibe === 'exam_grind'
          ? `${rest.name} × Instamart All-Nighter Kit`
          : vibe === 'hostel_birthday'
          ? `${rest.name} × Hostel Birthday Bash`
          : vibe === 'dineout_chill'
          ? `${rest.name} × Dineout Group Chill`
          : `${rest.name} × Instamart Squad Combo`,
      restaurantId: rest.restaurantId || rest.id,
      restaurantName: rest.name,
      restaurantRating: rest.rating || 4.4,
      image: rest.image || '',
      verticals: [...new Set(comboItems.map((i) => i.vertical))],
      items: comboItems,
      totalCost,
      perPersonCost,
      headcount,
      remainingBudget: Math.max(0, maxBudget - totalCost),
      savings: bundleSavings,
      etaMinutes: 5,
      deliveryFee: 0
    })
  }
  return combos
}

router.post('/generate', async (req, res, next) => {
  try {
    const intent = detectIntent(
      req.body.prompt,
      req.body.headcount,
      req.body.maxBudget,
      req.body.dietaryPref
    )
    const availableCredits = Math.max(0, Number(req.body.availableCampusCredits || 0))

    const address = await resolveHostelAddress('food')
    const [foodSearch, imSearch] = await Promise.all([
      callFoodMCP('search_restaurants', {
        query: intent.searchQuery,
        addressId: address.addressId,
        availabilityStatus: 'OPEN'
      }),
      callSwiggyMCP('im', 'search_products', {
        query: intent.imQuery,
        addressId: address.addressId
      })
    ])

    const rawRestaurants = Array.isArray(foodSearch.data?.restaurants)
      ? foodSearch.data.restaurants
      : []
    const openRestaurants = rawRestaurants
      .filter((r) => String(r.availabilityStatus || 'OPEN').toUpperCase() === 'OPEN')
      .slice(0, 5)

    const menuResults = await mapWithConcurrency(
      openRestaurants,
      async (restaurant) => {
        const restaurantId = restaurant.restaurantId || restaurant.id
        const menu = await callFoodMCP('get_restaurant_menu', {
          restaurantId,
          addressId: address.addressId
        })
        return {
          ...restaurant,
          restaurantId,
          menu: menu.data?.restaurant?.menu || menu.data?.menu || { items: menu.data?.items || [] },
          menuDegraded: menu.degraded,
          menuTrace: menu.trace
        }
      }, 4)

    const imProducts = Array.isArray(imSearch.data?.products) ? imSearch.data.products : []

    // Run existing budget-solver first for group-sized meals, then pair with Instamart & Dineout
    const vegCount = intent.dietaryPref === 'veg' ? intent.headcount : Math.ceil(intent.headcount / 2)
    const nonVegCount = intent.dietaryPref === 'veg' ? 0 : intent.headcount - vegCount
    const foodCap = Math.max(120, Math.round(intent.maxBudget * 0.8))

    const solverPlans = buildGroupCombos(menuResults, {
      headcount: intent.headcount,
      vegCount,
      nonVegCount,
      maxBudget: foodCap,
      flexDropActive: true
    })

    let combos = solverPlans
      .map((plan, idx) => {
        const foodItems = plan.items.map((item) => ({
          id: item.menu_item_id,
          menu_item_id: item.menu_item_id,
          name: item.name,
          price: Number(item.price),
          quantity: Number(item.quantity || 1),
          isVeg: item.isVeg !== false,
          vertical: 'FOOD',
          restaurantId: plan.restaurantId,
          restaurantName: plan.restaurantName
        }))
        const foodSpend = foodItems.reduce((sum, i) => sum + i.price * i.quantity, 0)
        const remainingForIm = Math.max(0, intent.maxBudget - foodSpend)
        const imAddons = pickInstamartAddons(imProducts, {
          vibe: intent.vibe,
          remainingBudget: remainingForIm,
          dietaryPref: intent.dietaryPref,
          headcount: intent.headcount
        })
        const imSpend = imAddons.reduce((sum, i) => sum + i.price * i.quantity, 0)
        const totalCost = foodSpend + imSpend
        if (totalCost > intent.maxBudget) return null

        const combinedItems = [...foodItems, ...imAddons]
        if (intent.vibe === 'dineout_chill' || intent.vibe === 'hostel_birthday') {
          const perk = intent.vibe === 'hostel_birthday' ? DINEOUT_PERKS[1] : DINEOUT_PERKS[0]
          combinedItems.push({ ...perk, quantity: 1 })
        }

        const matchedRest = menuResults.find((r) => r.restaurantId === plan.restaurantId)
        return {
          comboId: `mcp-combo-${plan.restaurantId}-${idx + 1}`,
          title:
            intent.vibe === 'exam_grind'
              ? `${plan.restaurantName} × Instamart All-Nighter`
              : intent.vibe === 'hostel_birthday'
              ? `${plan.restaurantName} × Birthday Wing Pack`
              : intent.vibe === 'dineout_chill'
              ? `${plan.restaurantName} × Dineout Chill`
              : `${plan.restaurantName} × Instamart Squad Pack`,
          restaurantId: plan.restaurantId,
          restaurantName: plan.restaurantName,
          restaurantRating: plan.restaurantRating || 4.4,
          image: matchedRest?.image || '',
          verticals: [...new Set(combinedItems.map((i) => i.vertical))],
          items: combinedItems,
          totalCost,
          perPersonCost: Math.ceil(totalCost / intent.headcount),
          headcount: intent.headcount,
          remainingBudget: Math.max(0, intent.maxBudget - totalCost),
          savings: 35 + Math.round(totalCost * 0.1),
          etaMinutes: 5,
          deliveryFee: 0
        }
      })
      .filter(Boolean)

    if (combos.length < 2) {
      const fallbackCombos = buildFallbackMealCombo(menuResults, imProducts, intent)
      const seenRest = new Set(combos.map((c) => c.restaurantId))
      for (const c of fallbackCombos) {
        if (!seenRest.has(c.restaurantId)) {
          combos.push(c)
          seenRest.add(c.restaurantId)
        }
        if (combos.length >= 3) break
      }
    }

    combos = combos.slice(0, 3).map((combo) => ({
      ...combo,
      effectiveAfterCredits: Math.max(0, combo.totalCost - availableCredits)
    }))

    const traces = [
      address.trace,
      foodSearch.trace,
      imSearch.trace,
      ...menuResults.map((r) => r.menuTrace)
    ].filter(Boolean)

    const degraded = Boolean(
      address.degraded ||
        foodSearch.degraded ||
        imSearch.degraded ||
        menuResults.some((r) => r.menuDegraded)
    )

    res.json({
      ok: true,
      parsedIntent: intent,
      combos,
      degraded,
      traces,
      addressLabel: address.label
    })
  } catch (error) {
    next(error)
  }
})

export default router

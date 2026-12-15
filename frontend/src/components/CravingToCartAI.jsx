import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Bot,
  Cake,
  Clock3,
  Loader2,
  Minus,
  MoonStar,
  Plus,
  ShoppingBag,
  Sparkles,
  Store,
  Users,
  Utensils,
  Wallet
} from 'lucide-react'
import { api } from '../services/api'
import { useStore } from '../context/StoreContext'
import { useOpsTelemetry } from '../context/OpsTelemetryContext'

const VIBE_PRESETS = [
  {
    id: 'exam_grind',
    label: '2 AM Exam Grind',
    prompt: '4 friends pulling an all-nighter with coffee and snacks under ₹450',
    headcount: 4,
    maxBudget: 450,
    dietaryPref: 'mixed',
    icon: MoonStar
  },
  {
    id: 'hostel_birthday',
    label: 'Hostel Wing Birthday',
    prompt: 'Midnight hostel birthday celebration with pizzas and snacks for 6 under ₹700',
    headcount: 6,
    maxBudget: 700,
    dietaryPref: 'veg',
    icon: Cake
  },
  {
    id: 'squad_feast',
    label: 'Squad Budget Feast',
    prompt: 'High-protein filling dinner feast for 4 under ₹440',
    headcount: 4,
    maxBudget: 440,
    dietaryPref: 'mixed',
    icon: Utensils
  },
  {
    id: 'dineout_chill',
    label: 'Off-Campus Dineout Chill',
    prompt: 'Off-campus dineout chill group combo for 4 under ₹500',
    headcount: 4,
    maxBudget: 500,
    dietaryPref: 'mixed',
    icon: Store
  }
]

const BUDGET_PILLS = [150, 300, 500, 800]

const LOCAL_INSTAMART_ITEMS = [
  { id: 'sku-sleepy-owl', name: 'Sleepy Owl Cold Brew Can', price: 85, isVeg: true },
  { id: 'sku-maggi-4', name: 'Maggi 2-Minute Noodles 4-Pack', price: 56, isVeg: true },
  { id: 'sku-sting', name: 'Sting Energy Drink', price: 50, isVeg: true },
  { id: 'sku-popcorn', name: 'Act II Instant Popcorn', price: 35, isVeg: true },
  { id: 'sku-lays', name: 'Lay\'s Classic Salted', price: 20, isVeg: true }
]

function buildLocalFallbackCombos(restaurants = [], { prompt, headcount, maxBudget, dietaryPref, availableCampusCredits = 0 }) {
  const text = String(prompt || '').toLowerCase()
  let vibe = 'squad_feast'
  if (/\b(exam|all-nighter|grind|2\s*am|coffee|study)\b/.test(text)) vibe = 'exam_grind'
  else if (/\b(birthday|bday|cake|wing|party)\b/.test(text)) vibe = 'hostel_birthday'
  else if (/\b(dineout|table|off-campus|chill|hangout)\b/.test(text)) vibe = 'dineout_chill'

  const combos = []
  for (const rest of restaurants.slice(0, 6)) {
    const rawMenu = Array.isArray(rest.menu) ? rest.menu : rest.menu?.items || []
    const eligible = rawMenu
      .filter((item) => Number(item.price) > 0 && (dietaryPref !== 'veg' || (item.veg ?? item.isVeg ?? true)))
      .sort((a, b) => Number(a.price) - Number(b.price))
    if (!eligible.length) continue

    const foodItems = []
    let foodSpend = 0
    const imReserve = maxBudget >= 250 ? 60 : 20
    const foodCap = Math.max(Number(eligible[0].price), maxBudget - imReserve)

    for (const dish of eligible) {
      const price = Number(dish.price)
      if (foodSpend + price <= foodCap && foodItems.length < Math.min(4, headcount + 1)) {
        foodItems.push({
          id: dish.id || dish.menu_item_id || `${rest.id}-${foodItems.length + 1}`,
          menu_item_id: dish.menu_item_id || dish.id || `${rest.id}-${foodItems.length + 1}`,
          name: dish.name,
          price,
          quantity: 1,
          isVeg: dish.veg ?? dish.isVeg ?? true,
          vertical: 'FOOD',
          restaurantId: rest.id || rest.restaurantId,
          restaurantName: rest.name
        })
        foodSpend += price
      }
    }

    if (!foodItems.length && Number(eligible[0].price) <= maxBudget) {
      const price = Number(eligible[0].price)
      foodItems.push({
        id: eligible[0].id || `${rest.id}-1`,
        menu_item_id: eligible[0].menu_item_id || eligible[0].id || `${rest.id}-1`,
        name: eligible[0].name,
        price,
        quantity: 1,
        isVeg: eligible[0].veg ?? eligible[0].isVeg ?? true,
        vertical: 'FOOD',
        restaurantId: rest.id || rest.restaurantId,
        restaurantName: rest.name
      })
      foodSpend = price
    }
    if (!foodItems.length) continue

    const rem = Math.max(0, maxBudget - foodSpend)
    const imItems = []
    let imSpend = 0
    for (const im of LOCAL_INSTAMART_ITEMS) {
      if (imItems.length >= (headcount >= 4 ? 2 : 1)) break
      if (imSpend + im.price <= rem) {
        imItems.push({ ...im, menu_item_id: im.id, quantity: 1, vertical: 'INSTAMART' })
        imSpend += im.price
      }
    }

    const totalCost = foodSpend + imSpend
    if (totalCost > maxBudget) continue

    const items = [...foodItems, ...imItems]
    if (vibe === 'dineout_chill' || vibe === 'hostel_birthday') {
      items.push({
        id: 'dineout-squad-pass',
        name: 'Dineout Squad Pass · 20% Off Group Table',
        price: 0,
        quantity: 1,
        isVeg: true,
        vertical: 'DINEOUT'
      })
    }

    combos.push({
      comboId: `local-combo-${rest.id || combos.length + 1}`,
      title:
        vibe === 'exam_grind'
          ? `${rest.name} × Instamart All-Nighter`
          : vibe === 'hostel_birthday'
          ? `${rest.name} × Birthday Wing Pack`
          : vibe === 'dineout_chill'
          ? `${rest.name} × Dineout Chill`
          : `${rest.name} × Instamart Squad Pack`,
      restaurantId: rest.id || rest.restaurantId,
      restaurantName: rest.name,
      restaurantRating: rest.rating || 4.4,
      image: rest.image || '',
      verticals: [...new Set(items.map((i) => i.vertical))],
      items,
      totalCost,
      perPersonCost: Math.ceil(totalCost / Math.max(1, headcount)),
      headcount,
      remainingBudget: Math.max(0, maxBudget - totalCost),
      savings: 35 + Math.round(totalCost * 0.1),
      effectiveAfterCredits: Math.max(0, totalCost - availableCampusCredits),
      etaMinutes: 5
    })
    if (combos.length >= 3) break
  }

  return {
    ok: true,
    degraded: true,
    parsedIntent: { vibe, headcount, maxBudget, dietaryPref },
    combos,
    traces: [
      { domain: 'food', tool: 'search_restaurants', status: 'FALLBACK', degraded: true, latencyMs: 4 },
      { domain: 'im', tool: 'search_products', status: 'FALLBACK', degraded: true, latencyMs: 3 }
    ]
  }
}

export default function CravingToCartAI() {
  const { user, restaurants, messSkipState, addComboToCart, addSplitTab, notify } = useStore()
  const { recordTelemetry } = useOpsTelemetry()
  const navigate = useNavigate()

  const [prompt, setPrompt] = useState('')
  const [headcount, setHeadcount] = useState(4)
  const [maxBudget, setMaxBudget] = useState(500)
  const [dietaryPref, setDietaryPref] = useState('mixed')
  const [activePreset, setActivePreset] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)
  const [splitLoggedComboId, setSplitLoggedComboId] = useState('')

  const runGeneration = async ({ nextPrompt, nextHeadcount, nextBudget, nextDiet }) => {
    setLoading(true)
    setError('')
    setSplitLoggedComboId('')
    const availableCampusCredits = user ? messSkipState?.campusCredits || 0 : 0
    try {
      const data = await api.generateAiCombo({
        prompt: nextPrompt,
        headcount: nextHeadcount,
        maxBudget: nextBudget,
        dietaryPref: nextDiet,
        availableCampusCredits
      })
      recordTelemetry(data)
      setResult(data)
    } catch {
      const fallback = buildLocalFallbackCombos(restaurants, {
        prompt: nextPrompt,
        headcount: nextHeadcount,
        maxBudget: nextBudget,
        dietaryPref: nextDiet,
        availableCampusCredits
      })
      if (fallback.combos.length > 0) {
        recordTelemetry(fallback)
        setResult(fallback)
      } else {
        setError('No matching combo fits under that budget. Try raising the budget cap.')
      }
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    setActivePreset('')
    runGeneration({
      nextPrompt: prompt.trim() || `${headcount} friends craving food & snacks under ₹${maxBudget}`,
      nextHeadcount: headcount,
      nextBudget: maxBudget,
      nextDiet: dietaryPref
    })
  }

  const handlePresetClick = (preset) => {
    setActivePreset(preset.id)
    setPrompt(preset.prompt)
    setHeadcount(preset.headcount)
    setMaxBudget(preset.maxBudget)
    setDietaryPref(preset.dietaryPref)
    runGeneration({
      nextPrompt: preset.prompt,
      nextHeadcount: preset.headcount,
      nextBudget: preset.maxBudget,
      nextDiet: preset.dietaryPref
    })
  }

  const handleAddCombo = (combo) => {
    const res = addComboToCart(combo)
    if (res?.reason === 'AUTH_REQUIRED') {
      navigate('/auth')
    }
  }

  const handleAutoSplit = (combo) => {
    if (!user) {
      notify('Please sign in to log per-head splits to your Pocket-Money Ledger', 'error')
      navigate('/auth')
      return
    }
    const peers = Math.max(1, Number(combo.headcount || headcount) - 1)
    for (let i = 1; i <= peers; i += 1) {
      addSplitTab({
        roommate: `Squadmate ${i}`,
        description: combo.title,
        amount: combo.perPersonCost,
        direction: 'receive'
      })
    }
    setSplitLoggedComboId(combo.comboId)
    notify(`Logged ${peers} × ₹${combo.perPersonCost} splits into your Pocket-Money Ledger`)
  }

  const visibleBudgetPills = BUDGET_PILLS.includes(maxBudget)
    ? BUDGET_PILLS
    : [...BUDGET_PILLS, maxBudget].sort((a, b) => a - b)

  return (
    <section className="craving-ai-card" aria-label="Craving-to-Cart AI and Study-Squad Combos">
      <div className="craving-ai-header">
        <div>
          <span className="craving-ai-badge">
            <Bot size={12} /> SWIGGY MCP · FOOD + INSTAMART + DINEOUT
          </span>
          <h3>Craving-to-Cart AI &amp; Study-Squad Combos</h3>
          <p>
            Describe your squad craving &amp; budget — MCP assembles a cross-vertical bundle under cap with
            5-min hostel arrival.
          </p>
        </div>
        <span className="craving-ai-eta-pill">
          <Clock3 size={13} /> 5-min Hostel Drop
        </span>
      </div>

      {/* Quick One-Tap Student Vibe Presets */}
      <div className="craving-ai-presets" role="group" aria-label="Student vibe presets">
        {VIBE_PRESETS.map((preset) => {
          const Icon = preset.icon
          return (
            <button
              key={preset.id}
              type="button"
              className={`craving-ai-preset ${activePreset === preset.id ? 'active' : ''}`}
              onClick={() => handlePresetClick(preset)}
            >
              <Icon size={14} />
              <span>{preset.label}</span>
            </button>
          )
        })}
      </div>

      {/* Natural-Language Prompt + Headcount + Budget Controls */}
      <form className="craving-ai-form" onSubmit={handleSubmit}>
        <div className="craving-ai-prompt-row">
          <div className="craving-ai-input-wrap">
            <Sparkles size={16} />
            <input
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              placeholder="Describe your squad craving & budget (e.g., 4 friends pulling an all-nighter under ₹450)..."
              aria-label="Describe your squad craving and budget"
            />
          </div>
          <button type="submit" className="button button-dark craving-ai-submit" disabled={loading}>
            {loading ? (
              <>
                <Loader2 size={15} className="spin" /> Generating via Swiggy MCP...
              </>
            ) : (
              <>
                <Sparkles size={15} /> Generate Combo
              </>
            )}
          </button>
        </div>

        <div className="craving-ai-controls">
          <div className="craving-ai-stepper">
            <Users size={14} />
            <span>Squad</span>
            <button
              type="button"
              aria-label="Decrease squad size"
              onClick={() => setHeadcount((h) => Math.max(1, h - 1))}
            >
              <Minus size={13} />
            </button>
            <strong className="tabular-nums">{headcount}</strong>
            <button
              type="button"
              aria-label="Increase squad size"
              onClick={() => setHeadcount((h) => Math.min(8, h + 1))}
            >
              <Plus size={13} />
            </button>
          </div>

          <div className="craving-ai-budget-pills" role="group" aria-label="Budget cap">
            <small>Budget</small>
            {visibleBudgetPills.map((amt) => (
              <button
                key={amt}
                type="button"
                className={maxBudget === amt ? 'active' : ''}
                onClick={() => setMaxBudget(amt)}
              >
                ₹{amt}
              </button>
            ))}
          </div>

          <div className="craving-ai-diet-pills" role="group" aria-label="Dietary preference">
            <button
              type="button"
              className={dietaryPref === 'mixed' ? 'active' : ''}
              onClick={() => setDietaryPref('mixed')}
            >
              Veg + Non-Veg
            </button>
            <button
              type="button"
              className={dietaryPref === 'veg' ? 'active' : ''}
              onClick={() => setDietaryPref('veg')}
            >
              Pure Veg
            </button>
          </div>
        </div>
      </form>

      {error && <p className="form-error">{error}</p>}

      {loading && (
        <div className="craving-ai-loading">
          <Loader2 size={18} className="spin" />
          <span>Querying Food MCP + Instamart MCP &amp; solving budget constraints...</span>
        </div>
      )}

      {!loading && result?.combos?.length > 0 && (
        <div className="craving-ai-results">
          <div className="craving-ai-trace-bar">
            <span>
              <Bot size={13} /> {result.traces?.length || 0} Swiggy MCP tool calls ·{' '}
              {result.degraded ? 'Deterministic Fixture Fallback' : 'Live MCP'} · ₹0 FlexDrop Gate Delivery
            </span>
            <small className="tabular-nums">
              Squad: {result.parsedIntent?.headcount} · Cap: ₹{result.parsedIntent?.maxBudget}
            </small>
          </div>

          <div className="craving-ai-combo-grid">
            {result.combos.map((combo) => (
              <article className="craving-ai-combo" key={combo.comboId}>
                <div className="craving-ai-combo-head">
                  <div>
                    <div className="craving-ai-verticals">
                      {combo.verticals?.map((v) => (
                        <span key={v} className={`craving-vertical-pill ${v.toLowerCase()}`}>
                          {v}
                        </span>
                      ))}
                    </div>
                    <h4>{combo.title}</h4>
                    <small>
                      ★ {combo.restaurantRating} · Arriving in {combo.etaMinutes || 5} mins
                    </small>
                  </div>
                  <div className="craving-ai-price-box">
                    <strong className="tabular-nums">₹{combo.totalCost}</strong>
                    <span className="tabular-nums">₹{combo.perPersonCost} / person</span>
                    <em className="tabular-nums">Save ₹{combo.savings}</em>
                  </div>
                </div>

                <ul className="craving-ai-item-list">
                  {combo.items.map((item, idx) => (
                    <li key={`${item.id}-${idx}`}>
                      <span className={`craving-vertical-tag ${item.vertical?.toLowerCase()}`}>
                        {item.vertical}
                      </span>
                      <span className="craving-item-name">
                        {item.quantity > 1 ? `${item.quantity} × ` : ''}
                        {item.name}
                      </span>
                      <strong className="tabular-nums">
                        {item.price > 0 ? `₹${item.price * (item.quantity || 1)}` : 'PASS'}
                      </strong>
                    </li>
                  ))}
                </ul>

                <div className="craving-ai-combo-actions">
                  <button
                    type="button"
                    className="button button-dark"
                    onClick={() => handleAddCombo(combo)}
                  >
                    <ShoppingBag size={14} /> Add Entire Combo to Cart
                  </button>
                  <button
                    type="button"
                    className="button button-outline"
                    onClick={() => handleAutoSplit(combo)}
                  >
                    <Wallet size={14} />{' '}
                    {splitLoggedComboId === combo.comboId
                      ? 'Logged to Ledger ✓'
                      : `Log ₹${combo.perPersonCost}/head Split`}
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}

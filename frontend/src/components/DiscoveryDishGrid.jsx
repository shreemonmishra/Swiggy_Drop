import { Check, Leaf, Plus } from 'lucide-react'
import { useStore } from '../context/StoreContext'

export default function DiscoveryDishGrid({ restaurants, title = '₹99 Store' }) {
  const { addToCart } = useStore()
  const dishes = restaurants.flatMap((restaurant) => (restaurant.menu || []).filter((food) => Number(food.price) <= 99).map((food) => ({ food, restaurant })))
  return <div className="discovery-dish-section">
    <div className="discovery-summary-strip"><strong>Showing {dishes.length} dishes under ₹99</strong><span>Ideal for solo student budgets.</span></div>
    <div className="discovery-dish-heading"><div><p className="eyebrow">Pocket-friendly picks</p><h2>{title}</h2></div><span>{restaurants.length} kitchens</span></div>
    <div className="discovery-dish-grid">{dishes.map(({ food, restaurant }) => <article className="discovery-dish-card" key={`${restaurant.id}-${food.id}`}><div className="discovery-dish-image"><img src={food.image || restaurant.image} alt={food.name} loading="lazy" onError={(event) => { event.currentTarget.style.display = 'none' }} /><span className="price-badge">₹99 Store</span><span className={`diet-dot ${food.veg || food.isVeg ? 'veg' : 'nonveg'}`} aria-label={food.veg || food.isVeg ? 'Vegetarian' : 'Non-vegetarian'} /></div><div className="discovery-dish-copy"><div className="discovery-dish-restaurant">{restaurant.name}</div><h3>{food.name}</h3><p>{food.description || 'Student-friendly comfort food.'}</p><div className="discovery-dish-bottom"><strong>₹{food.price}</strong><button type="button" onClick={() => addToCart(food, restaurant)}><Plus size={13} /> Add for ₹{food.price}</button></div></div></article>)}</div>{!dishes.length && <div className="empty-state compact"><Leaf size={28} /><h3>No dishes under ₹99 yet</h3><p>Try All for the full restaurant catalog.</p></div>}
  </div>
}

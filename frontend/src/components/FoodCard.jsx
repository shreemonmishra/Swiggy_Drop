import { Minus, Plus, Star } from 'lucide-react'
import { useStore } from '../context/StoreContext'

export default function FoodCard({ food, restaurant }) {
  const { cart, addToCart, updateQuantity } = useStore()
  const count = cart.find((item) => item.id === food.id)?.quantity || 0
  return <article className="food-row"><div className="food-copy"><span className={`food-marker ${food.veg ? 'veg' : 'nonveg'}`} /><h3>{food.name}</h3><p className="food-price">₹{food.price}</p>{food.rating && <span className="food-rating"><Star size={12} fill="currentColor" /> {food.rating}</span>}<p className="food-description">{food.description}</p></div><div className="food-image-wrap"><img src={food.image} alt={food.name} loading="lazy" />{count ? <div className="quantity-control"><button onClick={() => updateQuantity(food.id, -1)} aria-label="Decrease quantity"><Minus size={14} /></button><strong>{count}</strong><button onClick={() => addToCart(food, restaurant)} aria-label="Increase quantity"><Plus size={14} /></button></div> : <button className="add-button" onClick={() => addToCart(food, restaurant)}>ADD <Plus size={14} /></button>}</div></article>
}

import { ArrowRight, ShoppingBag } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useStore } from '../context/StoreContext'

export default function StickyCartBar() {
  const { cart, subtotal, flexDropJoined, user } = useStore()
  const navigate = useNavigate()
  const location = useLocation()
  const totalCartItems = cart.reduce((sum, item) => sum + Number(item.quantity || 0), 0)
  if (!user || !totalCartItems || location.pathname === '/cart' || location.pathname === '/checkout') return null
  return <div className="sticky-cart-bar" role="status">
    <div className="sticky-cart-summary"><ShoppingBag size={19} /><div><strong>{totalCartItems} Item{totalCartItems === 1 ? '' : 's'} <span>|</span> ₹{subtotal}</strong><small>{flexDropJoined ? 'FlexDrop ₹0 Delivery Active' : 'Add items or proceed to checkout'}</small></div></div>
    <button className="sticky-cart-action touch-target" onClick={() => navigate('/cart')}>View Cart &amp; Proceed <ArrowRight size={16} /></button>
  </div>
}

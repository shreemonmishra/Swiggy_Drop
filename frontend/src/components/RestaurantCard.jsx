import { Clock3, Star, BadgePercent } from 'lucide-react'
import { Link } from 'react-router-dom'

export default function RestaurantCard({ restaurant, compact = false }) {
  return <Link className={`restaurant-card ${compact ? 'compact-card' : ''}`} to={`/restaurant/${restaurant.id}`}>
    <div className="restaurant-image-wrap"><img src={restaurant.image} alt={restaurant.name} loading="lazy" /><div className="image-fade" />{restaurant.isNew && <span className="new-restaurant-badge">{restaurant.launchedLabel || 'NEW ON SWIGGY'}</span>}{restaurant.offer && <span className="offer-ribbon"><BadgePercent size={14} />{restaurant.offer}</span>}</div>
    <div className="restaurant-card-body"><div className="restaurant-title-row"><h3>{restaurant.name}</h3><span className="rating"><Star size={13} fill="currentColor" />{restaurant.rating}</span></div><p className="muted cuisine-line">{restaurant.cuisines.join(' · ')}</p>{(restaurant.hasOffer || restaurant.isNew) && <div className="restaurant-discovery-tags">{restaurant.hasOffer && <span className="offer-tag-badge">{restaurant.offerTag || restaurant.offer}</span>}{restaurant.isNew && <span className="intro-offer-tag">{restaurant.introOffer || 'Joined 2 weeks ago'}</span>}</div>}<div className="restaurant-meta"><span><Clock3 size={14} /> {restaurant.deliveryTime} min</span><span>₹{restaurant.priceForTwo} for two</span></div><p className="muted area-line">{restaurant.area}</p></div>
  </Link>
}

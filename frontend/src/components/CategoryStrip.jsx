import { Link } from 'react-router-dom'

export default function CategoryStrip({ categories }) {
  return <div className="category-strip">
    {categories.map((category) => (
      <Link to={`/search?q=${encodeURIComponent(category.name)}`} className="category-card" key={category.name}>
        <div className="category-image">
          <img src={category.image} alt={category.name} loading="lazy" />
          <span>{category.emoji}</span>
        </div>
        <strong>{category.name}</strong>
      </Link>
    ))}
  </div>
}

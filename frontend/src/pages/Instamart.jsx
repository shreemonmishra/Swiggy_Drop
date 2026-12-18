import { useEffect, useMemo, useState } from 'react'
import { Check, LoaderCircle, Package, Search, ShoppingBag } from 'lucide-react'
import { Link } from 'react-router-dom'
import { api } from '../services/api'
import { useStore } from '../context/StoreContext'

const INSTAMART_RESTAURANT = { id: 'instamart-campus', name: 'Instamart Quick Grocery', image: '' }

export default function Instamart() {
  const { addToCart } = useStore()
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    api.getInstamart().then((data) => {
      if (!active) return
      setProducts(data.products || [])
      setCategories(data.categories || [])
    }).catch((requestError) => active && setError(requestError.message)).finally(() => active && setLoading(false))
    return () => { active = false }
  }, [])

  const visibleProducts = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return products.filter((product) => {
      const matchesQuery = !needle || `${product.name} ${product.category}`.toLowerCase().includes(needle)
      const matchesCategory = category === 'all' || product.category === category
      return matchesQuery && matchesCategory && product.inStock !== false
    })
  }, [products, query, category])

  const groups = useMemo(() => categories
    .map((name) => ({ name, products: visibleProducts.filter((product) => product.category === name) }))
    .filter((group) => group.products.length), [categories, visibleProducts])

  return <div className="page-container listing-page catalog-page">
    <div className="breadcrumbs"><Link to="/">Home</Link><span>/</span>Instamart</div>
    <div className="catalog-sheet catalog-page-card">
      <div className="responsive-sheet-heading"><div><p className="eyebrow">Fast campus groceries</p><h1>Instamart Quick Grocery</h1><p className="catalog-page-subtitle">Snacks, coffee and late-night essentials delivered to your hostel.</p></div><ShoppingBag className="catalog-page-icon" size={28} /></div>
      <div className="catalog-toolbar">
        <label className="catalog-search"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search groceries" aria-label="Search groceries" /></label>
        <select className="catalog-select" value={category} onChange={(event) => setCategory(event.target.value)} aria-label="Filter grocery category"><option value="all">All categories</option>{categories.map((name) => <option key={name} value={name}>{name}</option>)}</select>
      </div>
      {loading && <div className="catalog-empty"><LoaderCircle className="spin" size={20} /> Loading groceries…</div>}
      {!loading && error && <div className="catalog-empty">{error}</div>}
      {!loading && !error && !groups.length && <div className="catalog-empty">No groceries match that search.</div>}
      <div className="catalog-groups">{groups.map((group) => <section className="catalog-group" key={group.name}><h2>{group.name}<span>{group.products.length} items</span></h2><div className="catalog-product-grid">{group.products.map((product) => <article className="catalog-product-card" key={product.skuId}><div className={`catalog-product-art category-${String(product.category || 'grocery').toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}><Package size={22} /><img src={product.imageUrl} alt="" loading="lazy" onError={(event) => { event.currentTarget.style.display = 'none' }} /></div><div className="catalog-product-copy"><strong title={product.name}>{product.name}</strong><small>{product.weight || 'Campus pack'} · {product.isVeg ? 'Veg' : 'Non-veg'}</small><div className="catalog-product-action"><b>₹{product.price}</b><button type="button" onClick={() => addToCart({ ...product, id: product.skuId }, INSTAMART_RESTAURANT)}><Check size={12} /> Add</button></div></div></article>)}</div></section>)}</div>
    </div>
  </div>
}

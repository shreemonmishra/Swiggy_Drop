import { ChevronRight } from 'lucide-react'

export default function CampusFeatureStrip({ features = [], onSelect }) {
  return <div className="campus-feature-carousel" aria-label="Campus delivery tools">
    {features.map(({ id, title, stripTitle, description, icon: Icon }) => <button className="campus-feature-card" key={id} onClick={() => onSelect?.(id)}>
      <span className="campus-feature-card-icon"><Icon size={18} /></span>
      <span className="campus-feature-card-copy"><strong>{stripTitle || title}</strong><small>{description}</small></span>
      <ChevronRight size={15} />
    </button>)}
  </div>
}

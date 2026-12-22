import { useEffect, useState } from 'react'
import { ChevronRight, GraduationCap, MoonStar, PackageCheck, ShieldCheck, Sparkles, Users, Wallet, X } from 'lucide-react'
import CampusFeatureStrip from './CampusFeatureStrip'
import GroupOrderModal from './GroupOrderModal'
import HostelRelayDrawer from './HostelRelayDrawer'
import ExamSurvivalCard from './ExamSurvivalCard'
import FlexDropSheet from './FlexDropSheet'
import MessSkipLedgerCard from './MessSkipLedgerCard'
import ResponsiveSheet from './ui/ResponsiveSheet'

const FEATURES = [
  { id: 'group', title: 'Group Order & Split', stripTitle: 'AI Group Order', description: 'Pick mixed Veg/Non-Veg combos under budget & split UPI', icon: Users },
  { id: 'flexdrop', title: 'Hostel FlexDrop', description: 'Pool with your hostel block for ₹0 delivery', icon: PackageCheck },
  { id: 'relay', title: 'Hostel Relay', stripTitle: 'Hostel Relay ₹25 Bounty', description: 'Deliver 2 neighbor bags from the gate & earn ₹25 Swiggy Cash', icon: ShieldCheck },
  { id: 'exam', title: 'Exam Night Survival', description: 'Late-night under-₹299 Instamart kits & hostel fallback', icon: MoonStar },
  { id: 'mess-skip', title: 'Mess-Skip & Pocket-Money', stripTitle: 'Mess-Skip +₹65', description: 'Trade skipped hostel mess meals for instant Campus Credits & split tabs', icon: Wallet }
]

export default function CampusHub() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [activeFeature, setActiveFeature] = useState(null)
  useEffect(() => {
    if (!menuOpen) return undefined
    const closeOnEscape = (event) => { if (event.key === 'Escape') setMenuOpen(false) }
    document.addEventListener('keydown', closeOnEscape)
    return () => document.removeEventListener('keydown', closeOnEscape)
  }, [menuOpen])
  useEffect(() => {
    const openFlexDrop = () => { setMenuOpen(false); setActiveFeature('flexdrop') }
    window.addEventListener('crumbly:open-flexdrop', openFlexDrop)
    return () => window.removeEventListener('crumbly:open-flexdrop', openFlexDrop)
  }, [])
  const closeFeature = () => setActiveFeature(null)
  const selectFeature = (id) => { setMenuOpen(false); setActiveFeature(id) }

  return <div className="campus-hub">
    <button className={`campus-hub-trigger ${menuOpen ? 'active' : ''}`} onClick={() => setMenuOpen((value) => !value)} aria-expanded={menuOpen} aria-haspopup="dialog"><GraduationCap size={17} /><span>Campus Hub</span><b>Live</b></button>
    {menuOpen && <div className="campus-hub-overlay" onClick={() => setMenuOpen(false)}><section className="campus-hub-menu" role="dialog" aria-label="Campus Hub" onClick={(event) => event.stopPropagation()}><div className="campus-hub-menu-heading"><div><p className="eyebrow"><Sparkles size={12} /> Campus tools</p><h2>Make campus delivery easier</h2></div><button className="icon-button" onClick={() => setMenuOpen(false)} aria-label="Close Campus Hub"><X size={17} /></button></div><CampusFeatureStrip features={FEATURES} onSelect={selectFeature} /><div className="campus-hub-feature-list">{FEATURES.map(({ id, title, description, icon: Icon }) => <button className="campus-hub-feature" key={id} onClick={() => selectFeature(id)}><span className="campus-hub-feature-icon"><Icon size={17} /></span><span><strong>{title}</strong><small>{description}</small></span><ChevronRight size={16} /></button>)}</div></section></div>}

    <GroupOrderModal open={activeFeature === 'group'} onClose={closeFeature} />
    <ResponsiveSheet isOpen={activeFeature === 'flexdrop'} onClose={closeFeature} eyebrow="Campus Hub · Hostel batching" title="Hostel FlexDrop"><FlexDropSheet /></ResponsiveSheet>
    <HostelRelayDrawer open={activeFeature === 'relay'} onClose={closeFeature} />
    <ExamSurvivalCard open={activeFeature === 'exam'} onClose={closeFeature} />
    <MessSkipLedgerCard openSheet={activeFeature === 'mess-skip'} onCloseSheet={closeFeature} hideCard />
  </div>
}

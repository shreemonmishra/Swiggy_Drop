import { useState } from 'react'
import { ArrowRight, GraduationCap, MoonStar, PackageCheck, ShieldCheck, Users } from 'lucide-react'
import CravingToCartAI from '../components/CravingToCartAI'
import MessSkipLedgerCard from '../components/MessSkipLedgerCard'
import CampusFeatureStrip from '../components/CampusFeatureStrip'
import GroupOrderModal from '../components/GroupOrderModal'
import HostelRelayDrawer from '../components/HostelRelayDrawer'
import ExamSurvivalCard from '../components/ExamSurvivalCard'
import FlexDropSheet from '../components/FlexDropSheet'
import ResponsiveSheet from '../components/ui/ResponsiveSheet'

const CAMPUS_FEATURES = [
  { id: 'group', title: 'Group Order & Split', stripTitle: 'AI Group Order', description: 'Pick mixed Veg/Non-Veg combos under budget & split UPI', icon: Users },
  { id: 'flexdrop', title: 'Hostel FlexDrop', description: 'Pool with your hostel block for ₹0 delivery', icon: PackageCheck },
  { id: 'relay', title: 'Hostel Relay', stripTitle: 'Hostel Relay ₹25 Bounty', description: 'Deliver 2 neighbor bags from the gate & earn ₹25 Swiggy Cash', icon: ShieldCheck },
  { id: 'exam', title: 'Exam Night Survival', description: 'Late-night under-₹299 Instamart kits & hostel fallback', icon: MoonStar }
]

export function CravingAiPage() {
  return (
    <div className="page-container campus-dedicated-page">
      <CravingToCartAI />
    </div>
  )
}

export function MessLedgerPage() {
  return (
    <div className="page-container campus-dedicated-page">
      <MessSkipLedgerCard />
    </div>
  )
}

export function HostelSplitsPage() {
  const [activeCampusFeature, setActiveCampusFeature] = useState(null)

  return (
    <div className="page-container campus-dedicated-page">
      <section className="campus-home-section" style={{ paddingTop: 0 }}>
        <div className="campus-home-heading">
          <div>
            <p className="eyebrow"><GraduationCap size={14} /> Campus Hub</p>
            <h2>Built for hostel drops &amp; group splits</h2>
          </div>
          <button type="button" className="inline-link inline-button" onClick={() => setActiveCampusFeature('group')}>
            Launch group planner <ArrowRight size={15} />
          </button>
        </div>
        <CampusFeatureStrip features={CAMPUS_FEATURES} onSelect={setActiveCampusFeature} />
      </section>

      <GroupOrderModal open={activeCampusFeature === 'group'} onClose={() => setActiveCampusFeature(null)} />
      <ResponsiveSheet isOpen={activeCampusFeature === 'flexdrop'} onClose={() => setActiveCampusFeature(null)} eyebrow="Campus Hub · Hostel batching" title="Hostel FlexDrop">
        <FlexDropSheet />
      </ResponsiveSheet>
      <HostelRelayDrawer open={activeCampusFeature === 'relay'} onClose={() => setActiveCampusFeature(null)} />
      <ExamSurvivalCard open={activeCampusFeature === 'exam'} onClose={() => setActiveCampusFeature(null)} />
    </div>
  )
}

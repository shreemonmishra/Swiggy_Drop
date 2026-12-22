import { lazy, Suspense } from 'react'
import { Routes, Route } from 'react-router-dom'
import Header from './components/Header'
import Toast from './components/Toast'
import ErrorBoundary from './components/ErrorBoundary'
import Home from './pages/Home'
import StickyCartBar from './components/StickyCartBar'
import OpsTelemetryPanel from './components/OpsTelemetryPanel'
import CampusAgentWidget from './components/CampusAgentWidget'

const Restaurants = lazy(() => import('./pages/Restaurants'))
const Instamart = lazy(() => import('./pages/Instamart'))
const Dineout = lazy(() => import('./pages/Dineout'))
const RestaurantDetails = lazy(() => import('./pages/RestaurantDetails'))
const SearchResults = lazy(() => import('./pages/SearchResults'))
const Cart = lazy(() => import('./pages/Cart'))
const Checkout = lazy(() => import('./pages/Checkout'))
const Orders = lazy(() => import('./pages/Orders'))
const TrackOrder = lazy(() => import('./pages/TrackOrder'))
const PoolOrderHandoff = lazy(() => import('./pages/PoolOrderHandoff'))
const PoolHub = lazy(() => import('./pages/PoolHub'))
const CravingAiPage = lazy(() => import('./pages/CampusFeaturePages').then((m) => ({ default: m.CravingAiPage })))
const MessLedgerPage = lazy(() => import('./pages/CampusFeaturePages').then((m) => ({ default: m.MessLedgerPage })))
const HostelSplitsPage = lazy(() => import('./pages/CampusFeaturePages').then((m) => ({ default: m.HostelSplitsPage })))
const Profile = lazy(() => import('./pages/Profile'))
const Offers = lazy(() => import('./pages/Offers'))
const Auth = lazy(() => import('./pages/Auth'))
const NotFound = lazy(() => import('./pages/NotFound'))
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'))
const PartnerDashboard = lazy(() => import('./pages/PartnerDashboard'))

function RouteFallback() {
  return <div className="page-container empty-state compact"><p className="muted">Loading page…</p></div>
}

export default function App() {
  return <div className="app-shell">
    <Header />
    <main>
      <ErrorBoundary>
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/restaurants" element={<Restaurants />} />
            <Route path="/instamart" element={<Instamart />} />
            <Route path="/dineout" element={<Dineout />} />
            <Route path="/restaurant/:id" element={<RestaurantDetails />} />
            <Route path="/search" element={<SearchResults />} />
            <Route path="/cart" element={<Cart />} />
            <Route path="/checkout" element={<Checkout />} />
            <Route path="/orders" element={<Orders />} />
            <Route path="/orders/:id" element={<TrackOrder />} />
            <Route path="/orders/:id/pool-handoff" element={<PoolOrderHandoff />} />
            <Route path="/pool-hub" element={<PoolHub />} />
            <Route path="/craving-ai" element={<CravingAiPage />} />
            <Route path="/mess-ledger" element={<MessLedgerPage />} />
            <Route path="/hostel-splits" element={<HostelSplitsPage />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/offers" element={<Offers />} />
            <Route path="/auth" element={<Auth />} />
            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="/partner" element={<PartnerDashboard />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </ErrorBoundary>
    </main>
    <StickyCartBar />
    <OpsTelemetryPanel />
    <CampusAgentWidget />
    <Toast />
  </div>
}

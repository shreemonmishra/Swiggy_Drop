import { Routes, Route } from 'react-router-dom'
import Header from './components/Header'
import Toast from './components/Toast'
import Home from './pages/Home'
import Restaurants from './pages/Restaurants'
import Instamart from './pages/Instamart'
import Dineout from './pages/Dineout'
import RestaurantDetails from './pages/RestaurantDetails'
import SearchResults from './pages/SearchResults'
import Cart from './pages/Cart'
import Checkout from './pages/Checkout'
import Orders from './pages/Orders'
import TrackOrder from './pages/TrackOrder'
import PoolOrderHandoff from './pages/PoolOrderHandoff'
import PoolHub from './pages/PoolHub'
import { CravingAiPage, MessLedgerPage, HostelSplitsPage } from './pages/CampusFeaturePages'
import Profile from './pages/Profile'
import Offers from './pages/Offers'
import Auth from './pages/Auth'
import NotFound from './pages/NotFound'
import AdminDashboard from './pages/AdminDashboard'
import PartnerDashboard from './pages/PartnerDashboard'
import StickyCartBar from './components/StickyCartBar'
import OpsTelemetryPanel from './components/OpsTelemetryPanel'
import CampusAgentWidget from './components/CampusAgentWidget'

export default function App() {
  return <div className="app-shell">
    <Header />
    <main><Routes>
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
    </Routes></main>
    <StickyCartBar />
    <OpsTelemetryPanel />
    <CampusAgentWidget />
    <Toast />
  </div>
}

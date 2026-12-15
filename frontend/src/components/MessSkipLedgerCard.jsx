import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Clock3,
  Coins,
  Plus,
  ReceiptText,
  Sparkles,
  Users,
  UtensilsCrossed,
  Wallet
} from 'lucide-react'
import { useStore } from '../context/StoreContext'
import ResponsiveSheet from './ui/ResponsiveSheet'

function getMealCutoffMeta(nowMs) {
  const now = new Date(nowMs)
  const target = new Date(nowMs)
  const mins = now.getHours() * 60 + now.getMinutes()

  let mealLabel = 'Dinner'
  let cutoffLabel = 'Dinner Cutoff 7:30 PM'

  if (mins < 12 * 60 + 30) {
    mealLabel = 'Lunch'
    cutoffLabel = 'Lunch Cutoff 12:30 PM'
    target.setHours(12, 30, 0, 0)
  } else if (mins < 19 * 60 + 30) {
    mealLabel = 'Dinner'
    cutoffLabel = 'Dinner Cutoff 7:30 PM'
    target.setHours(19, 30, 0, 0)
  } else {
    mealLabel = 'Tomorrow Lunch'
    cutoffLabel = 'Next Cutoff · 12:30 PM'
    target.setDate(target.getDate() + 1)
    target.setHours(12, 30, 0, 0)
  }

  const diffSec = Math.max(0, Math.floor((target.getTime() - now.getTime()) / 1000))
  const hh = String(Math.floor(diffSec / 3600)).padStart(2, '0')
  const mm = String(Math.floor((diffSec % 3600) / 60)).padStart(2, '0')
  const ss = String(diffSec % 60).padStart(2, '0')

  return { mealLabel, cutoffLabel, countdown: `${hh}:${mm}:${ss}` }
}

function formatTimeLabel(iso) {
  if (!iso) return ''
  try {
    return new Date(iso).toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit'
    })
  } catch {
    return ''
  }
}

export default function MessSkipLedgerCard({ openSheet = false, onCloseSheet, hideCard = false }) {
  const { user, messSkipState, toggleMessSkip, addSplitTab, settleSplitTab } = useStore()
  const [internalSheetOpen, setInternalSheetOpen] = useState(false)
  const [activeSheetTab, setActiveSheetTab] = useState('splits')
  const [nowMs, setNowMs] = useState(Date.now())
  const [justCredited, setJustCredited] = useState(false)
  const [splitForm, setSplitForm] = useState({
    roommate: '',
    description: '',
    amount: '',
    direction: 'receive'
  })

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  const sheetOpen = Boolean(openSheet || internalSheetOpen)
  const closeSheet = () => {
    setInternalSheetOpen(false)
    onCloseSheet?.()
  }

  const cutoff = useMemo(() => getMealCutoffMeta(nowMs), [nowMs])
  const splitTabs = messSkipState?.splitTabs || []
  const pendingTabs = useMemo(() => splitTabs.filter((tab) => !tab.settled), [splitTabs])
  const settledTabs = useMemo(() => splitTabs.filter((tab) => tab.settled), [splitTabs])

  const toReceiveTotal = useMemo(
    () =>
      pendingTabs
        .filter((tab) => tab.direction === 'receive')
        .reduce((sum, tab) => sum + Number(tab.amount || 0), 0),
    [pendingTabs]
  )
  const toPayTotal = useMemo(
    () =>
      pendingTabs
        .filter((tab) => tab.direction === 'pay')
        .reduce((sum, tab) => sum + Number(tab.amount || 0), 0),
    [pendingTabs]
  )

  const handleToggleMessSkip = () => {
    const res = toggleMessSkip()
    if (res?.ok && res.isSkippedTonight) {
      setJustCredited(true)
      setTimeout(() => setJustCredited(false), 2600)
    }
  }

  const handleLogSplit = (event) => {
    event.preventDefault()
    const res = addSplitTab(splitForm)
    if (res?.ok) {
      setSplitForm({ roommate: '', description: '', amount: '', direction: 'receive' })
      setActiveSheetTab('splits')
    }
  }

  const transactions = messSkipState?.ledgerTransactions || []

  return (
    <>
      {!hideCard && (
        <section className="mess-ledger-card" aria-label="Mess-Skip and Pocket-Money Ledger">
          <div className="mess-ledger-header">
            <div className="mess-ledger-title-group">
              <span className="mess-exclusive-pill">
                <Sparkles size={11} /> CAMPUS EXCLUSIVE
              </span>
              <h3>Mess-Skip &amp; Pocket-Money Ledger</h3>
              <p>Convert skipped hostel mess meals into instant Swiggy Campus Credits &amp; settle roommate tabs.</p>
            </div>
            <div className="mess-wallet-pill">
              <Wallet size={16} />
              <div>
                <small>Campus Credit Wallet</small>
                <strong className="tabular-nums">
                  {user ? `₹${messSkipState.campusCredits} available` : '₹65 / skipped meal'}
                </strong>
              </div>
            </div>
          </div>

          {!user ? (
            <div className="mess-auth-preview">
              <div className="mess-auth-preview-copy">
                <span className="mess-auth-preview-icon">
                  <UtensilsCrossed size={18} />
                </span>
                <div>
                  <strong>Sign in with Campus ID to unlock Mess-Skip Credits</strong>
                  <small>
                    Toggle &ldquo;Skipping Mess Tonight&rdquo; before cutoff to mint +₹65 instant credits, track
                    roommate IOUs, and redeem directly at checkout.
                  </small>
                </div>
              </div>
              <div className="mess-auth-preview-actions">
                <span className="mess-cutoff-chip tabular-nums">
                  <Clock3 size={12} /> {cutoff.cutoffLabel} · {cutoff.countdown}
                </span>
                <Link className="button button-dark mess-signin-cta" to="/auth">
                  Sign in to unlock
                </Link>
              </div>
            </div>
          ) : (
            <div className="mess-ledger-body">
              <div className={`mess-skip-switch-card ${messSkipState.isSkippedTonight ? 'active' : ''}`}>
                <div className="mess-skip-copy">
                  <div className="mess-skip-badges">
                    <span className="mess-cutoff-chip tabular-nums">
                      <Clock3 size={12} /> {cutoff.cutoffLabel} · {cutoff.countdown}
                    </span>
                    {justCredited && (
                      <span className="mess-credited-badge">
                        <CheckCircle2 size={12} /> +₹65 Credited!
                      </span>
                    )}
                  </div>
                  <strong>
                    Skipping Mess Tonight ({cutoff.mealLabel})
                  </strong>
                  <small>
                    {messSkipState.isSkippedTonight
                      ? 'Active · +₹65 Swiggy Campus Credits credited to your wallet. Toggle off before cutoff to reverse.'
                      : 'Skipping hostel mess? Trade in tonight’s meal allowance for +₹65 instant Swiggy Campus Credits.'}
                  </small>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={messSkipState.isSkippedTonight}
                  className={`mess-toggle-btn ${messSkipState.isSkippedTonight ? 'on' : ''}`}
                  onClick={handleToggleMessSkip}
                >
                  <span className="mess-toggle-track">
                    <span className="mess-toggle-thumb" />
                  </span>
                  <span className="mess-toggle-label">
                    {messSkipState.isSkippedTonight ? 'Skipped · +₹65' : 'Skip & Mint +₹65'}
                  </span>
                </button>
              </div>

              <div className="mess-split-strip">
                <div className="mess-split-balances">
                  <div className="mess-balance-chip receive">
                    <ArrowDownLeft size={14} />
                    <div>
                      <small>To Receive</small>
                      <strong className="tabular-nums">+₹{toReceiveTotal}</strong>
                    </div>
                  </div>
                  <div className="mess-balance-chip pay">
                    <ArrowUpRight size={14} />
                    <div>
                      <small>To Pay</small>
                      <strong className="tabular-nums">₹{toPayTotal}</strong>
                    </div>
                  </div>
                </div>

                <div className="mess-iou-preview-list">
                  {pendingTabs.length > 0 ? (
                    pendingTabs.slice(0, 2).map((tab) => (
                      <span
                        key={tab.id}
                        className={`mess-iou-pill ${tab.direction === 'receive' ? 'receive' : 'pay'}`}
                      >
                        {tab.direction === 'receive'
                          ? `${tab.roommate} owes ₹${tab.amount} — ${tab.description}`
                          : `You owe ${tab.roommate} ₹${tab.amount} — ${tab.description}`}
                      </span>
                    ))
                  ) : (
                    <span className="mess-iou-pill settled">All roommate split tabs settled 🎉</span>
                  )}
                </div>

                <button
                  type="button"
                  className="button button-outline mess-manage-btn"
                  onClick={() => {
                    setActiveSheetTab('splits')
                    setInternalSheetOpen(true)
                  }}
                >
                  <Users size={14} /> Manage Ledger / Split Tab
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      <ResponsiveSheet
        isOpen={sheetOpen}
        onClose={closeSheet}
        eyebrow="Campus Pocket-Money"
        title="Mess-Skip & Split-Tabs Ledger"
        wide
      >
        {!user ? (
          <div className="mess-sheet-auth">
            <Coins size={32} />
            <h3>Sign in with your Campus ID</h3>
            <p>
              Unlock instant ₹65 Mess-Skip wallet credits, log shared hostel food tabs with roommates, and
              redeem credits at checkout.
            </p>
            <Link className="button button-dark" to="/auth" onClick={closeSheet}>
              Sign in now
            </Link>
          </div>
        ) : (
          <div className="mess-sheet-content">
            <div className="mess-sheet-summary">
              <div className="mess-sheet-metric wallet">
                <small>Campus Credits</small>
                <strong className="tabular-nums">₹{messSkipState.campusCredits}</strong>
              </div>
              <div className="mess-sheet-metric receive">
                <small>To Receive</small>
                <strong className="tabular-nums">+₹{toReceiveTotal}</strong>
              </div>
              <div className="mess-sheet-metric pay">
                <small>To Pay</small>
                <strong className="tabular-nums">₹{toPayTotal}</strong>
              </div>
            </div>

            <div className="mess-sheet-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={activeSheetTab === 'splits'}
                className={activeSheetTab === 'splits' ? 'active' : ''}
                onClick={() => setActiveSheetTab('splits')}
              >
                <Users size={14} /> Split Tabs ({pendingTabs.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeSheetTab === 'log'}
                className={activeSheetTab === 'log' ? 'active' : ''}
                onClick={() => setActiveSheetTab('log')}
              >
                <Plus size={14} /> Log Split
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeSheetTab === 'history'}
                className={activeSheetTab === 'history' ? 'active' : ''}
                onClick={() => setActiveSheetTab('history')}
              >
                <ReceiptText size={14} /> Credit Ledger ({transactions.length})
              </button>
            </div>

            {activeSheetTab === 'splits' && (
              <div className="mess-sheet-panel">
                {pendingTabs.length === 0 ? (
                  <div className="mess-empty-tab">
                    <p>No pending roommate IOUs right now.</p>
                    <button
                      type="button"
                      className="button button-outline"
                      onClick={() => setActiveSheetTab('log')}
                    >
                      <Plus size={14} /> Log a new split
                    </button>
                  </div>
                ) : (
                  <div className="mess-tab-list">
                    {pendingTabs.map((tab) => (
                      <div className="mess-tab-row" key={tab.id}>
                        <div className="mess-tab-info">
                          <span className={`mess-dir-badge ${tab.direction}`}>
                            {tab.direction === 'receive' ? 'They owe you' : 'You owe'}
                          </span>
                          <strong>
                            {tab.direction === 'receive'
                              ? `${tab.roommate} owes ₹${tab.amount}`
                              : `You owe ${tab.roommate} ₹${tab.amount}`}
                          </strong>
                          <small>
                            {tab.description} · {formatTimeLabel(tab.createdAt)}
                          </small>
                        </div>
                        <div className="mess-tab-actions">
                          <button
                            type="button"
                            className="small-button outline"
                            onClick={() => settleSplitTab(tab.id, 'UPI')}
                          >
                            Settle via UPI
                          </button>
                          <button
                            type="button"
                            className="small-button"
                            onClick={() => settleSplitTab(tab.id, 'CAMPUS_CREDITS')}
                          >
                            {tab.direction === 'receive' ? 'Collect Credits' : 'Pay w/ Credits'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {settledTabs.length > 0 && (
                  <div className="mess-settled-section">
                    <h4>Recently settled</h4>
                    {settledTabs.slice(0, 4).map((tab) => (
                      <div className="mess-settled-row" key={tab.id}>
                        <span>
                          <CheckCircle2 size={13} /> {tab.roommate} · ₹{tab.amount} ({tab.description})
                        </span>
                        <small>{tab.settledVia === 'CAMPUS_CREDITS' ? 'Campus Credits' : 'UPI'}</small>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeSheetTab === 'log' && (
              <form className="mess-log-form" onSubmit={handleLogSplit}>
                <label>
                  Roommate Name
                  <input
                    required
                    value={splitForm.roommate}
                    onChange={(event) =>
                      setSplitForm((prev) => ({ ...prev, roommate: event.target.value }))
                    }
                    placeholder="e.g., Kabir, Sneha, Aarav"
                  />
                </label>
                <div className="mess-log-row">
                  <label>
                    Amount (₹)
                    <input
                      type="number"
                      min="1"
                      required
                      value={splitForm.amount}
                      onChange={(event) =>
                        setSplitForm((prev) => ({ ...prev, amount: event.target.value }))
                      }
                      placeholder="85"
                    />
                  </label>
                  <label>
                    Split Direction
                    <select
                      value={splitForm.direction}
                      onChange={(event) =>
                        setSplitForm((prev) => ({ ...prev, direction: event.target.value }))
                      }
                    >
                      <option value="receive">They owe me</option>
                      <option value="pay">I owe them</option>
                    </select>
                  </label>
                </div>
                <label>
                  Order / Item Note
                  <input
                    value={splitForm.description}
                    onChange={(event) =>
                      setSplitForm((prev) => ({ ...prev, description: event.target.value }))
                    }
                    placeholder="e.g., Late Night Biryani, Maggi Run"
                  />
                </label>
                <button type="submit" className="button button-dark full-width">
                  <Plus size={15} /> Add to Split-Tabs Ledger
                </button>
              </form>
            )}

            {activeSheetTab === 'history' && (
              <div className="mess-sheet-panel">
                {transactions.length === 0 ? (
                  <p className="muted">No wallet transactions logged yet.</p>
                ) : (
                  <div className="mess-history-list">
                    {transactions.map((tx) => (
                      <div className="mess-history-row" key={tx.id}>
                        <div>
                          <strong>{tx.title}</strong>
                          <small>
                            {tx.subtitle} · {formatTimeLabel(tx.timestamp)}
                          </small>
                        </div>
                        <span className={`mess-tx-amount ${tx.type === 'credit' ? 'credit' : 'debit'} tabular-nums`}>
                          {tx.type === 'credit' ? `+₹${tx.amount}` : `-₹${tx.amount}`}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </ResponsiveSheet>
    </>
  )
}

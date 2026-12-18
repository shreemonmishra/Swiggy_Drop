import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowRight, GripVertical, LoaderCircle, Mic, MicOff, Send, ShieldAlert, ShoppingBag, Sparkles, Utensils, X } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { api } from '../services/api'
import useVoiceInput from '../hooks/useVoiceInput'
import { useOpsTelemetry } from '../context/OpsTelemetryContext'
import { useStore } from '../context/StoreContext'

const STARTERS = [
  '4 dost, 2 veg 2 non veg 800 ke andar',
  'Food under ₹99',
  'Late night Instamart kit',
  'Block B pool khula hai kya?'
]
const POSITION_KEY = 'swiggy_drop_ai_pos'
const EDGE_PADDING = 12
const FLOATING_SIZE = 48

function clampPosition(position) {
  if (typeof window === 'undefined') return position
  return {
    x: Math.max(EDGE_PADDING, Math.min(Number(position?.x) || 0, window.innerWidth - FLOATING_SIZE - EDGE_PADDING)),
    y: Math.max(EDGE_PADDING, Math.min(Number(position?.y) || 0, window.innerHeight - FLOATING_SIZE - EDGE_PADDING))
  }
}

function defaultPosition() {
  if (typeof window === 'undefined') return { x: 0, y: 0 }
  const bottomOffset = window.innerWidth <= 760 ? 140 : 88
  return clampPosition({ x: window.innerWidth - 76, y: window.innerHeight - bottomOffset })
}

function readSavedPosition() {
  if (typeof window === 'undefined') return null
  try {
    const saved = JSON.parse(window.localStorage.getItem(POSITION_KEY) || 'null')
    return saved && Number.isFinite(Number(saved.x)) && Number.isFinite(Number(saved.y)) ? clampPosition(saved) : null
  } catch {
    return null
  }
}

function savePosition(position) {
  try { window.localStorage.setItem(POSITION_KEY, JSON.stringify(position)) } catch {}
}

function clampDrawerPosition(position, rect) {
  if (typeof window === 'undefined') return position
  const width = rect?.width || 410
  const height = rect?.height || Math.min(700, window.innerHeight - 40)
  return {
    x: Math.max(EDGE_PADDING, Math.min(position.x, window.innerWidth - width - EDGE_PADDING)),
    y: Math.max(EDGE_PADDING, Math.min(position.y, window.innerHeight - height - EDGE_PADDING))
  }
}

function cardAction(card) {
  if (card.type === 'GROUP_COMBO') return 'Load Combo into Cart'
  if (card.type === 'STORE_99_ITEM') return 'Add Item'
  if (card.type === 'INSTAMART_BUNDLE') return 'Load Kit into Cart'
  if (card.type === 'DINEOUT_VENUE') return 'Open Dineout'
  if (card.type === 'POOL_STATUS' || card.type === 'GUARD_STATUS') return 'Open Pool & Guard Custody'
  if (card.type === 'LARGE_ORDER') return 'Open Large Orders'
  return null
}

function cardMeta(card) {
  if (card.type === 'DINEOUT_VENUE') return `${card.venue?.location || 'Campus area'} · ${card.venue?.rating ? `★ ${card.venue.rating}` : ''}`
  if (card.type === 'POOL_STATUS') return `${card.pool?.participantsCount || 0}/${card.pool?.targetCapacity || 0} participants · ₹0 delivery`
  if (card.type === 'GUARD_STATUS') return 'Main Gate #2 • Rack B-2'
  return null
}

export default function CampusAgentWidget() {
  const { recordTelemetry } = useOpsTelemetry()
  const { user, cart, addComboToCart, addExamBundleToCart, addToCart, notify } = useStore()
  const navigate = useNavigate()
  const location = useLocation()
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [messages, setMessages] = useState([
    { id: 'welcome', role: 'assistant', content: 'Hi! I can help with campus food, ₹99 dishes, Instamart kits, Dineout, hostel pools, and guard custody.', cards: [] }
  ])
  const [position, setPosition] = useState(() => readSavedPosition() || defaultPosition())
  const [drawerPosition, setDrawerPosition] = useState(null)
  const { speechSupported: micSupported, isListening: listening, toggleListening, error: micError } = useVoiceInput({ onTranscript: setInput })
  const dragStartRef = useRef(null)
  const drawerDragRef = useRef(null)
  const drawerRef = useRef(null)
  const endRef = useRef(null)
  const totalCartItems = cart.reduce((sum, item) => sum + Number(item.quantity || 0), 0)
  const stickyVisible = Boolean(user && totalCartItems && location.pathname !== '/cart' && location.pathname !== '/checkout')

  useEffect(() => {
    if (micError === 'not-allowed') notify('Microphone access denied — allow mic in browser settings or type instead', 'error')
  }, [micError])

  useEffect(() => {
    const openAgent = (event) => {
      const message = event.detail?.message
      if (!message) return
      setInput(message)
      setOpen(true)
    }
    window.addEventListener('crumbly:open-agent', openAgent)
    return () => window.removeEventListener('crumbly:open-agent', openAgent)
  }, [])

  useEffect(() => {
    const onResize = () => {
      setPosition((current) => clampPosition(current))
      setDrawerPosition((current) => current ? clampDrawerPosition(current, drawerRef.current?.getBoundingClientRect()) : current)
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, open, loading])

  const onFloatingPointerDown = (event) => {
    if (event.button !== undefined && event.button !== 0) return
    event.currentTarget.setPointerCapture?.(event.pointerId)
    dragStartRef.current = { pointerId: event.pointerId, pointerX: event.clientX, pointerY: event.clientY, originX: position.x, originY: position.y, moved: false }
  }

  const onFloatingPointerMove = (event) => {
    const drag = dragStartRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    const dx = event.clientX - drag.pointerX
    const dy = event.clientY - drag.pointerY
    if (!drag.moved && Math.hypot(dx, dy) <= 6) return
    drag.moved = true
    drag.currentPosition = clampPosition({ x: drag.originX + dx, y: drag.originY + dy })
    setPosition(drag.currentPosition)
    event.preventDefault()
  }

  const onFloatingPointerUp = (event) => {
    const drag = dragStartRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    if (drag.moved) savePosition(clampPosition(drag.currentPosition || position))
    else setOpen((current) => !current)
    dragStartRef.current = null
    event.currentTarget.releasePointerCapture?.(event.pointerId)
  }

  const onDrawerPointerDown = (event) => {
    if (window.innerWidth < 640 || event.target.closest('button')) return
    const rect = drawerRef.current?.getBoundingClientRect()
    if (!rect) return
    event.currentTarget.setPointerCapture?.(event.pointerId)
    drawerDragRef.current = { pointerId: event.pointerId, pointerX: event.clientX, pointerY: event.clientY, originX: rect.left, originY: rect.top, moved: false }
  }

  const onDrawerPointerMove = (event) => {
    const drag = drawerDragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    const dx = event.clientX - drag.pointerX
    const dy = event.clientY - drag.pointerY
    if (!drag.moved && Math.hypot(dx, dy) <= 6) return
    drag.moved = true
    setDrawerPosition(clampDrawerPosition({ x: drag.originX + dx, y: drag.originY + dy }, drawerRef.current?.getBoundingClientRect()))
    event.preventDefault()
  }

  const onDrawerPointerUp = (event) => {
    if (drawerDragRef.current?.pointerId !== event.pointerId) return
    drawerDragRef.current = null
    event.currentTarget.releasePointerCapture?.(event.pointerId)
  }

  const resetPosition = () => {
    const next = defaultPosition()
    setPosition(next)
    setDrawerPosition(null)
    try { window.localStorage.removeItem(POSITION_KEY) } catch {}
  }

  const submit = async (event) => {
    event?.preventDefault()
    const message = input.trim()
    if (!message || loading) return
    setInput('')
    setMessages((current) => [...current, { id: `user-${Date.now()}`, role: 'user', content: message, cards: [] }])
    setLoading(true)
    try {
      const result = await api.campusAgent({ message, hostelBlock: 'Hostel Block B', history: messages.slice(-8).map((item) => ({ role: item.role, content: item.content })) })
      recordTelemetry(result)
      setMessages((current) => [...current, { id: `assistant-${Date.now()}`, role: 'assistant', ...result }])
    } catch (error) {
      setMessages((current) => [...current, { id: `error-${Date.now()}`, role: 'assistant', content: error.message || 'I could not reach the campus assistant.', cards: [] }])
    } finally {
      setLoading(false)
    }
  }

  const handleCardAction = (card) => {
    if (card.type === 'GROUP_COMBO') {
      const result = addComboToCart(card.combo)
      if (result?.ok) notify('Combo loaded into your cart')
      return
    }
    if (card.type === 'STORE_99_ITEM') { addToCart(card.item, card.restaurant); return }
    if (card.type === 'INSTAMART_BUNDLE') { addExamBundleToCart(card.bundle); return }
    if (card.type === 'DINEOUT_VENUE') { navigate('/dineout'); return }
    if (card.type === 'POOL_STATUS' || card.type === 'GUARD_STATUS') { navigate('/pool-hub'); return }
    if (card.type === 'LARGE_ORDER') navigate('/restaurants?discovery=large')
  }

  return createPortal(<>
    {open && <section ref={drawerRef} className="campus-agent-drawer" style={drawerPosition ? { left: `${drawerPosition.x}px`, top: `${drawerPosition.y}px`, right: 'auto', bottom: 'auto' } : undefined} role="dialog" aria-modal="true" aria-labelledby="campus-agent-title">
      <header className="campus-agent-header" onPointerDown={onDrawerPointerDown} onPointerMove={onDrawerPointerMove} onPointerUp={onDrawerPointerUp} title="Drag to move chat">
        <div className="campus-agent-title-wrap"><GripVertical className="campus-agent-grip" size={15} /><span className="campus-agent-icon"><Sparkles size={17} /></span><div><h2 id="campus-agent-title">Swiggy Drop AI</h2><small>Grounded in Swiggy MCP · Guardrails Active</small></div></div>
        <div className="campus-agent-header-actions"><button type="button" className="campus-agent-reset" onPointerDown={(event) => event.stopPropagation()} onClick={resetPosition} title="Reset Position">Reset</button><button type="button" className="campus-agent-close" onPointerDown={(event) => event.stopPropagation()} onClick={() => setOpen(false)} aria-label="Close Swiggy Drop AI"><X size={17} /></button></div>
      </header>
      <div className="campus-agent-messages" aria-live="polite">
        {messages.map((message) => <article className={`campus-agent-message ${message.role === 'user' ? 'user' : 'assistant'}`} key={message.id}>
          <p>{message.content || message.reply}</p>
          {message.blocked && <div className="campus-agent-shield"><ShieldAlert size={17} /><div><strong>Request blocked safely</strong><small>{message.guardrailReason === 'OUT_OF_SCOPE_CAMPUS_ASSISTANT' ? 'I only handle Swiggy campus food, grocery, Dineout, pool, and guard-custody needs.' : 'I cannot help bypass safety checks, expose private data, or create an unconfirmed order.'}</small></div></div>}
          {message.cards?.length > 0 && <div className="campus-agent-cards">{message.cards.map((card) => <div className="campus-agent-card" key={card.id || card.title}><div className="campus-agent-card-heading"><span className="campus-agent-card-kind">{card.type === 'DINEOUT_VENUE' ? <Utensils size={13} /> : card.type === 'STORE_99_ITEM' || card.type === 'INSTAMART_BUNDLE' ? <ShoppingBag size={13} /> : <Sparkles size={13} />}</span><strong>{card.title}</strong></div><p>{card.description}</p>{cardMeta(card) && <small className="campus-agent-card-meta">{cardMeta(card)}</small>}{card.type === 'GROUP_COMBO' && <small className="campus-agent-card-total">₹{card.totalPayable} total · max ₹{card.combo?.perPersonUpiSplit}/person</small>}{card.type === 'LARGE_ORDER' && <small className="campus-agent-card-meta">10 · 15 · 25 · 50 people · {card.savings}</small>}<button type="button" className="campus-agent-card-action" onClick={() => handleCardAction(card)}>{cardAction(card)} <ArrowRight size={13} /></button></div>)}</div>}
        </article>)}
        {loading && <article className="campus-agent-message assistant"><p className="campus-agent-loading"><LoaderCircle className="spin" size={15} /> Checking grounded campus data…</p></article>}
        <div ref={endRef} />
      </div>
      <div className="campus-agent-starters">{STARTERS.map((starter) => <button type="button" key={starter} onClick={() => setInput(starter)}>{starter}</button>)}</div>
      <form className="campus-agent-input-row" onSubmit={submit}><input value={input} onChange={(event) => setInput(event.target.value)} placeholder="Ask about food, khana, pool or Instamart…" aria-label="Ask Swiggy Drop AI" maxLength={400} />{micSupported && <button type="button" className={`campus-agent-mic ${listening ? 'recording' : ''}`} onClick={toggleListening} aria-label={listening ? 'Stop voice input' : 'Start voice input'}>{listening ? <MicOff size={17} /> : <Mic size={17} />}</button>}<button type="submit" className="campus-agent-send" disabled={!input.trim() || loading} aria-label="Send message"><Send size={16} /></button></form>
      <footer className="campus-agent-footer"><ShieldAlert size={12} /> Preview only · final checkout always requires your explicit action</footer>
    </section>}
    {!open && <button type="button" className="campus-agent-launcher" style={{ left: `${position.x}px`, top: `${position.y}px`, right: 'auto', bottom: 'auto' }} onPointerDown={onFloatingPointerDown} onPointerMove={onFloatingPointerMove} onPointerUp={onFloatingPointerUp} title="Click to chat • Drag to move" aria-label="Open Swiggy Drop AI"><GripVertical size={15} /><Sparkles size={18} /><span>Ask campus AI</span></button>}
  </>, document.body)
}

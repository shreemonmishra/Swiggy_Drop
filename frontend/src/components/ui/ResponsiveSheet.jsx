import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'

let bodyScrollLockCount = 0
let bodyOverflowBeforeLock = ''

function lockBodyScroll() {
  if (bodyScrollLockCount === 0) bodyOverflowBeforeLock = document.body.style.overflow
  bodyScrollLockCount += 1
  document.body.style.overflow = 'hidden'
}

function unlockBodyScroll() {
  bodyScrollLockCount = Math.max(0, bodyScrollLockCount - 1)
  if (bodyScrollLockCount === 0) document.body.style.overflow = bodyOverflowBeforeLock
}

export default function ResponsiveSheet({ isOpen, onClose, eyebrow, title, children, wide = false }) {
  const sheetRef = useRef(null)
  const triggerRef = useRef(null)
  const [mounted, setMounted] = useState(false)
  const onCloseRef = useRef(onClose)
  const titleId = `sheet-title-${String(title || 'dialog').toLowerCase().replace(/[^a-z0-9]+/g, '-')}`

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    setMounted(true)
    return () => setMounted(false)
  }, [])

  useEffect(() => {
    if (!isOpen || !mounted) return undefined
    triggerRef.current = document.activeElement
    const onKeyDown = (event) => { if (event.key === 'Escape') onCloseRef.current() }
    document.addEventListener('keydown', onKeyDown)
    lockBodyScroll()
    requestAnimationFrame(() => sheetRef.current?.querySelector('button, input, select, [tabindex]:not([tabindex="-1"])')?.focus())
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      unlockBodyScroll()
      triggerRef.current?.focus?.()
    }
  }, [isOpen, mounted])

  if (!isOpen || !mounted) return null

  const sheet = <div className="responsive-sheet-backdrop" onClick={onClose}>
    <section ref={sheetRef} className={`responsive-sheet ${wide ? 'responsive-sheet-wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby={titleId} onClick={(event) => event.stopPropagation()}>
      <div className="responsive-sheet-handle" aria-hidden="true" />
      <div className="responsive-sheet-heading"><div>{eyebrow && <p className="eyebrow">{eyebrow}</p>}<h2 id={titleId}>{title}</h2></div><button className="icon-button touch-target" onClick={onClose} aria-label={`Close ${title}`}><X size={19} /></button></div>
      <div className="responsive-sheet-body">{children}</div>
    </section>
  </div>

  return createPortal(sheet, document.body)
}

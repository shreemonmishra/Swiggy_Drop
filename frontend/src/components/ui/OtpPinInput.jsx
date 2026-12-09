import { useEffect, useRef } from 'react'

export default function OtpPinInput({ value = '', onChange, label, disabled = false }) {
  const refs = useRef([])
  const digits = String(value).replace(/\D/g, '').slice(0, 4).split('')
  while (digits.length < 4) digits.push('')

  useEffect(() => {
    refs.current = refs.current.slice(0, 4)
  }, [])

  const setDigits = (nextDigits, focusIndex = null) => {
    const nextValue = nextDigits.join('').slice(0, 4)
    onChange(nextValue)
    if (focusIndex !== null) requestAnimationFrame(() => refs.current[focusIndex]?.focus())
  }

  const handleChange = (index, rawValue) => {
    const entered = rawValue.replace(/\D/g, '')
    const next = [...digits]
    if (!entered) {
      next[index] = ''
      setDigits(next)
      return
    }
    const pasted = entered.slice(0, 4 - index).split('')
    pasted.forEach((digit, offset) => { next[index + offset] = digit })
    setDigits(next, Math.min(3, index + pasted.length))
  }

  const handleKeyDown = (index, event) => {
    if (event.key === 'Backspace' && !digits[index] && index > 0) {
      const next = [...digits]
      next[index - 1] = ''
      setDigits(next, index - 1)
    }
    if (event.key === 'ArrowLeft' && index > 0) refs.current[index - 1]?.focus()
    if (event.key === 'ArrowRight' && index < 3) refs.current[index + 1]?.focus()
  }

  const handlePaste = (event) => {
    event.preventDefault()
    const pasted = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, 4).split('')
    const next = ['', '', '', '']
    pasted.forEach((digit, index) => { next[index] = digit })
    setDigits(next, Math.min(3, pasted.length))
  }

  return <div className="otp-pin-input" role="group" aria-label={label || 'Four digit code'}>
    {digits.map((digit, index) => <input key={index} ref={(element) => { refs.current[index] = element }} className="otp-pin-box touch-target tabular-nums" value={digit} inputMode="numeric" pattern="[0-9]*" maxLength={1} aria-label={`${label || 'Code'} digit ${index + 1}`} disabled={disabled} onChange={(event) => handleChange(index, event.target.value)} onKeyDown={(event) => handleKeyDown(index, event)} onPaste={handlePaste} />)}
  </div>
}

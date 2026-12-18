import { useCallback, useEffect, useRef, useState } from 'react'

export function looksLikeCampusCommand(value) {
  return /\b(?:dost|friends?|roommates?|under\s+\d{2,4}|\d{2,4}\s+ke\s+andar|pool|khula|guard|exam\s+night|instamart|bina\s+otp)\b/i.test(String(value || ''))
}

export default function useVoiceInput({ onTranscript, onFinal } = {}) {
  const speechSupported = typeof window !== 'undefined' && ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window)
  const recognitionRef = useRef(null)
  const onTranscriptRef = useRef(onTranscript)
  const onFinalRef = useRef(onFinal)
  const [isListening, setIsListening] = useState(false)
  const [error, setError] = useState(null)

  onTranscriptRef.current = onTranscript
  onFinalRef.current = onFinal

  useEffect(() => {
    if (!speechSupported) return undefined
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition
    const recognition = new Recognition()
    recognition.lang = 'en-IN'
    recognition.interimResults = true
    recognition.continuous = false
    recognition.maxAlternatives = 1
    recognition.onstart = () => {
      setError(null)
      setIsListening(true)
    }
    recognition.onresult = (event) => {
      const transcript = Array.from(event.results).map((result) => result[0]?.transcript || '').join(' ').trim()
      if (!transcript) return
      onTranscriptRef.current?.(transcript)
      const lastResult = event.results[event.results.length - 1]
      if (lastResult?.isFinal) onFinalRef.current?.(transcript)
    }
    recognition.onerror = (event) => {
      setError(event.error || 'speech-error')
      setIsListening(false)
    }
    recognition.onend = () => setIsListening(false)
    recognitionRef.current = recognition

    return () => {
      try { recognition.stop() } catch {}
      recognitionRef.current = null
      setIsListening(false)
    }
  }, [speechSupported])

  const startListening = useCallback(() => {
    if (!recognitionRef.current || isListening) return
    setError(null)
    try { recognitionRef.current.start() } catch (caught) { setError(caught?.message || 'speech-error') }
  }, [isListening])

  const stopListening = useCallback(() => {
    if (!recognitionRef.current) return
    try { recognitionRef.current.stop() } catch {}
    setIsListening(false)
  }, [])

  const toggleListening = useCallback(() => {
    if (isListening) stopListening()
    else startListening()
  }, [isListening, startListening, stopListening])

  return { speechSupported, isListening, startListening, stopListening, toggleListening, error }
}

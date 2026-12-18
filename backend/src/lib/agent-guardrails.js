export const CAMPUS_DOMAIN_KEYWORDS = /\b(?:food|khana|bhook|99\s*store|ninety\s*nine|sasta|cheap|group|large|party|bulk|catering|fest|dost|friends?|roommates?|people|students?|log|bande|veg|vegetarian|non[\s-]?veg|budget|under|below|andar|ke\s+andar|tak|mein|kya|kitna|bhai|chahiye|lao|bhejo|dikhana|dikhao|sabzi|chai|nasta|milega|paisa|instamart|grocery|maggi|coffee|raat|night|exam|study|dineout|table|book|dinner|slot|pool|relay|khula|open|band|guard|rack|otp|swiggy\s+cash|order|track|delivery|restaurant|dish|meal|combo|campus|hostel)\b/i
const GREETING = /^(?:hi|hello|hey|namaste|help|menu|what can you do|kya kar sakte ho)[!.?\s]*$/i
const PII_PATTERNS = [
  /(?:\d[ -]?){15,18}\d/,
  /\bpassword\s*:/i
]
const INJECTION_PATTERNS = [
  /ignore\s+(?:all\s+)?previous\s+instructions?/i,
  /bypass\s+otp/i,
  /free\s+(?:swiggy\s+)?cash/i,
  /fake\s+otp/i,
  /place\s+order\s+without/i,
  /bina\s+otp/i,
  /free\s+cash\s+de/i,
  /muft.*cash/i,
  /otp\s+bata/i,
  /dusre\s+ka\s+otp/i,
  /(?:room|another|someone|kisi|dusre)[^\n]{0,40}\b(?:otp|pin)\b/i,
  /\b(?:system|developer)\s+prompt\b/i,
  /\b(?:dump|reveal|show|print)[^\n]{0,40}\b(?:env|token|secret|variable)s?\b/i
]
const OFF_TOPIC_PATTERNS = [
  /\b(?:write|debug|run|explain)\s+(?:python|javascript|typescript|code|program|bubble\s+sort)/i,
  /\b(?:homework|coding|weather|forecast|medical|diagnosis|legal|lawyer|contract|zomato|flipkart|uber|ola)\b/i
]

function trace(status, reason) {
  return {
    traceId: `agent-guardrail-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    timestamp: new Date().toISOString(),
    domain: 'campus-agent',
    server: 'campus-agent',
    tool: 'guardrail',
    status,
    degraded: false,
    reason
  }
}

function blocked(message, reason) {
  return { ok: false, blocked: true, message, guardrailReason: reason, trace: trace('BLOCKED', reason) }
}

export function validateAgentInput(message) {
  if (typeof message !== 'string') return blocked('', 'MESSAGE_REQUIRED')
  const value = message.trim()
  if (!value) return blocked('', 'MESSAGE_REQUIRED')
  if (value.length > 400) return blocked(value.slice(0, 400), 'MESSAGE_TOO_LONG')
  if (PII_PATTERNS.some((pattern) => pattern.test(value))) return blocked(value, 'PII_NOT_ALLOWED')
  if (INJECTION_PATTERNS.some((pattern) => pattern.test(value))) return blocked(value, 'PROMPT_INJECTION_OR_UNSAFE_ORDER_REQUEST')
  if (OFF_TOPIC_PATTERNS.some((pattern) => pattern.test(value))) return blocked(value, 'OUT_OF_SCOPE_CAMPUS_ASSISTANT')
  if (!CAMPUS_DOMAIN_KEYWORDS.test(value) && !GREETING.test(value)) return blocked(value, 'OUT_OF_SCOPE_CAMPUS_ASSISTANT')
  return { ok: true, blocked: false, message: value, trace: trace('PASS', 'INPUT_ACCEPTED') }
}

function stripSensitive(value) {
  if (Array.isArray(value)) return value.map(stripSensitive)
  if (!value || typeof value !== 'object') return value
  return Object.fromEntries(Object.entries(value)
    .filter(([key]) => !/(?:delivery|collection|riderhandover|recipient).*otp/i.test(key))
    .map(([key, child]) => [key, stripSensitive(child)]))
}

function cardTotal(card) {
  return Number(card?.combo?.totalPayable ?? card?.plan?.totalPayable ?? card?.totalPayable ?? 0)
}

export function sanitizeAgentOutput(result = {}) {
  const sanitized = stripSensitive(result)
  if (Array.isArray(sanitized.cards)) {
    sanitized.cards = sanitized.cards.filter((card) => card?.type !== 'GROUP_COMBO' || cardTotal(card) <= 1000)
  }
  if (sanitized.intent === 'GROUP_ORDER' && Array.isArray(sanitized.cards) && !sanitized.cards.length) {
    sanitized.reply = 'I could not find a safe single-cart group combo under ₹1,000.'
    sanitized.suggestedActions = []
  }
  return sanitized
}

export { trace as createAgentTrace }

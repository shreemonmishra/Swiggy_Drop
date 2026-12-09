export function requiredFields(body, fields) { return fields.filter((field) => body[field] === undefined || body[field] === null || body[field] === '') }
export function cleanEmail(email) { return String(email || '').trim().toLowerCase() }
export function safeTotal(items = []) { return items.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 0), 0) }

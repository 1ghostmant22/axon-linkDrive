const BANNED_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function stripTags(str) {
  return str
    .replace(/<[^>]*>/g, '')
    .replace(/[<>]/g, '')
    .trim();
}

function deepSanitize(value, depth = 0) {
  if (depth > 10) return value;
  if (typeof value === 'string') return stripTags(value);
  if (Array.isArray(value)) return value.map(item => deepSanitize(item, depth + 1));
  if (value !== null && typeof value === 'object') {
    const clean = {};
    for (const key of Object.keys(value)) {
      if (BANNED_KEYS.has(key)) continue;
      clean[key] = deepSanitize(value[key], depth + 1);
    }
    return clean;
  }
  return value;
}

function normalizePhone(phone) {
  if (typeof phone !== 'string') return phone;
  let p = phone.replace(/[\s\-().]/g, '');
  if (p.startsWith('00')) p = '+' + p.slice(2);
  return p;
}

function sanitizeBody(req, res, next) {
  if (req.body && typeof req.body === 'object') {
    req.body = deepSanitize(req.body);
    if (req.body.phone) req.body.phone = normalizePhone(req.body.phone);
  }
  next();
}

module.exports = { sanitizeBody };

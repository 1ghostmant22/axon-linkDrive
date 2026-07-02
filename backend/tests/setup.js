const jwt = require('jsonwebtoken');

process.env.NODE_ENV = 'development';
process.env.JWT_SECRET = 'test-secret-key-axonlink-2026';
process.env.JWT_EXPIRES_IN = '7d';
// Fallback DB URL in case .env isn't loaded yet
if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL = 'postgresql://postgres:mamane882515@localhost:5432/axonlink_drive';
}

function generateToken(userId, role = 'PASSENGER') {
  return jwt.sign({ userId, role }, process.env.JWT_SECRET, { expiresIn: '1h' });
}

function authHeader(userId, role) {
  return { Authorization: `Bearer ${generateToken(userId, role)}` };
}

module.exports = { generateToken, authHeader };

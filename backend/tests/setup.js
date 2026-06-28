const jwt = require('jsonwebtoken');

process.env.NODE_ENV = 'development';
process.env.JWT_SECRET = 'test-secret-key-axonlink-2026';
process.env.JWT_EXPIRES_IN = '7d';

function generateToken(userId, role = 'PASSENGER') {
  return jwt.sign({ userId, role }, process.env.JWT_SECRET, { expiresIn: '1h' });
}

function authHeader(userId, role) {
  return { Authorization: `Bearer ${generateToken(userId, role)}` };
}

module.exports = { generateToken, authHeader };

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const routes = require('./routes');
const { errorHandler } = require('./middlewares/errorHandler');
const { sanitizeBody } = require('./middlewares/sanitize');
const { apiLimiter } = require('./middlewares/rateLimiter');

const app = express();

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc:  ["'self'"],
      scriptSrc:   ["'self'"],
      styleSrc:    ["'self'", "'unsafe-inline'"],
      imgSrc:      ["'self'", 'data:', 'https://res.cloudinary.com'],
      connectSrc:  ["'self'"],
      fontSrc:     ["'self'"],
      objectSrc:   ["'none'"],
      frameSrc:    ["'none'"],
    },
  },
  crossOriginEmbedderPolicy: false,
}));

const allowedOrigins = [
  // Valeurs par défaut dev
  'http://localhost:8081',
  'http://localhost:5173',
  // Production Vercel
  'https://axon-link-drive.vercel.app',
  // Variables d'environnement (supportent plusieurs URLs séparées par virgule)
  ...(process.env.CLIENT_URL ? process.env.CLIENT_URL.split(',').map(s => s.trim()) : []),
  ...(process.env.ADMIN_URL  ? process.env.ADMIN_URL.split(',').map(s => s.trim())  : []),
].filter(Boolean);

app.use(cors({
  origin: (origin, cb) => {
    if (!origin) return cb(null, true);
    if (process.env.CLIENT_URL === '*') return cb(null, true);
    if (allowedOrigins.includes(origin)) return cb(null, true);
    cb(new Error('Not allowed by CORS'));
  },
  credentials: true,
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(sanitizeBody);
app.use(apiLimiter);

app.use('/api/v1', routes);
app.get('/health', (req, res) => res.json({ status: 'OK', service: 'Axon Link Drive API' }));
app.use(errorHandler);

module.exports = app;

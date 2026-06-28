require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const routes = require('./routes');
const { errorHandler } = require('./middlewares/errorHandler');
const { sanitizeBody } = require('./middlewares/sanitize');

const app = express();

app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_URL || '*', credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(sanitizeBody);

app.use('/api/v1', routes);
app.get('/health', (req, res) => res.json({ status: 'OK', service: 'Axon Link Drive API' }));
app.use(errorHandler);

module.exports = app;

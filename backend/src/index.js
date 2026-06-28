require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { apiLimiter } = require('./middlewares/rateLimiter');
const { initSocket } = require('./socket');
const { startRideTimeoutChecker } = require('./services/rideTimeout.service');
const { startSubscriptionReminder } = require('./services/subscriptionReminder.service');
const routes = require('./routes');
const { errorHandler } = require('./middlewares/errorHandler');
const { sanitizeBody } = require('./middlewares/sanitize');

const app = express();
const server = http.createServer(app);
const io = initSocket(server);
startRideTimeoutChecker(io);
startSubscriptionReminder();

app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(sanitizeBody);
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use(apiLimiter);

app.use('/api/v1', routes);
app.get('/health', (req, res) => res.json({ status: 'OK', service: 'Axon Link Drive API' }));
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => console.log(`Axon Link Drive API - port ${PORT}`));

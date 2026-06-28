require('dotenv').config();
const http = require('http');
const morgan = require('morgan');
const { apiLimiter } = require('./middlewares/rateLimiter');
const { initSocket } = require('./socket');
const { startRideTimeoutChecker } = require('./services/rideTimeout.service');
const { startSubscriptionReminder } = require('./services/subscriptionReminder.service');
const app = require('./app');

app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use(apiLimiter);

const server = http.createServer(app);
const io = initSocket(server);
startRideTimeoutChecker(io);
startSubscriptionReminder();

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => console.log(`Axon Link Drive API - port ${PORT}`));

// Doit être requis en premier pour que l'instrumentation Sentry capture tout le reste.
const Sentry = require('./instrument');
const http = require('http');
const morgan = require('morgan');
const { initSocket } = require('./socket');
const { startRideTimeoutChecker } = require('./services/rideTimeout.service');
const { startSubscriptionReminder } = require('./services/subscriptionReminder.service');
const { dispatchScheduledRides } = require('./controllers/scheduled.controller');
const app = require('./app');

app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

// Erreurs qui ne passent pas par une requête HTTP (services en arrière-plan,
// tâches planifiées) — sans ça, Sentry ne verrait jamais que la moitié des crashs.
process.on('uncaughtException', (err) => { Sentry.captureException(err); console.error('[uncaughtException]', err); });
process.on('unhandledRejection', (err) => { Sentry.captureException(err); console.error('[unhandledRejection]', err); });

const server = http.createServer(app);
const io = initSocket(server);
startRideTimeoutChecker(io);
startSubscriptionReminder();
setInterval(async () => {
  const n = await dispatchScheduledRides();
  if (n > 0) console.log(`[Scheduled] ${n} course(s) programmée(s) lancée(s)`);
}, 60 * 1000);

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => console.log(`Axon Link Drive API - port ${PORT}`));

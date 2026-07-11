// Doit être importé en tout premier, avant tout autre module (y compris express),
// pour que l'instrumentation automatique de Sentry fonctionne correctement.
require('dotenv').config();
const Sentry = require('@sentry/node');

if (process.env.SENTRY_DSN) {
  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.NODE_ENV || 'development',
    tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 0,
  });
  console.log('[Sentry] Monitoring activé');
} else {
  console.log('[Sentry] SENTRY_DSN non configuré — monitoring désactivé');
}

module.exports = Sentry;

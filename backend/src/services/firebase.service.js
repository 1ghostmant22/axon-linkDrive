const admin = require('firebase-admin');
let initialized = false;

function init() {
  if (initialized) return;
  if (!process.env.FIREBASE_PROJECT_ID || !process.env.FIREBASE_CLIENT_EMAIL || !process.env.FIREBASE_PRIVATE_KEY) {
    console.warn('[Firebase] Variables manquantes — authentification Firebase désactivée');
    return;
  }
  try {
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId: process.env.FIREBASE_PROJECT_ID,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
      }),
    });
    initialized = true;
    console.log('[Firebase] Admin SDK initialisé');
  } catch (err) {
    console.error('[Firebase] Erreur initialisation:', err.message);
  }
}

const verifyFirebaseToken = async (idToken) => {
  init();
  if (!initialized) throw new Error('Firebase non configuré');
  return admin.auth().verifyIdToken(idToken);
};

const createCustomToken = async (uid, claims = {}) => {
  init();
  if (!initialized) throw new Error('Firebase non configuré');
  return admin.auth().createCustomToken(uid, claims);
};

module.exports = { verifyFirebaseToken, createCustomToken };

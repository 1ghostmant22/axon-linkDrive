/**
 * Service d'intégration MyNita (Mobile Money Niger)
 * MyNita est l'agrégateur de paiement mobile au Niger
 * Supporte : Airtel Money, Zamani Cash, etc.
 *
 * Doc API : https://mynita.ne/api (à confirmer avec MyNita)
 * En attendant les vraies clés, le service expose des méthodes
 * compatibles avec leur API standard.
 */

const axios = require('axios');

const MYNITA_BASE_URL = process.env.MYNITA_BASE_URL || 'https://api.mynita.ne/v1';
const MYNITA_API_KEY  = process.env.MYNITA_API_KEY;
const MYNITA_SECRET   = process.env.MYNITA_SECRET;
const MYNITA_MERCHANT = process.env.MYNITA_MERCHANT_ID;

// Plans et tarifs
const SUBSCRIPTION_PRICES = {
  WEEKLY:  1500,  // FCFA
  MONTHLY: 5000,  // FCFA
};

/**
 * Initier un paiement MyNita (débit mobile money)
 * Le client reçoit une notification sur son téléphone pour confirmer
 */
const initiatePayment = async ({ phone, amount, orderId, description }) => {
  if (process.env.NODE_ENV === 'development') {
    // Mode dev : simuler un paiement réussi
    console.log(`[MyNita DEV] Paiement simulé: ${amount} FCFA vers ${phone} | Order: ${orderId}`);
    return {
      success: true,
      reference: `DEV-${Date.now()}`,
      orderId,
      status: 'PENDING',
      message: 'Notification envoyée au client (simulée)'
    };
  }

  try {
    const response = await axios.post(`${MYNITA_BASE_URL}/payments/initiate`, {
      merchant_id: MYNITA_MERCHANT,
      phone_number: phone,
      amount,
      currency: 'XOF',
      order_id: orderId,
      description,
      callback_url: `${process.env.APP_URL}/api/v1/payments/mynita/callback`,
    }, {
      headers: {
        'X-API-Key': MYNITA_API_KEY,
        'X-API-Secret': MYNITA_SECRET,
        'Content-Type': 'application/json',
      },
      timeout: 15000,
    });

    return {
      success: true,
      reference: response.data.reference,
      orderId: response.data.order_id,
      status: response.data.status,
      message: response.data.message,
    };
  } catch (err) {
    console.error('[MyNita] Erreur initiation:', err.response?.data || err.message);
    return {
      success: false,
      error: err.response?.data?.message || 'Erreur de connexion MyNita',
    };
  }
};

/**
 * Vérifier le statut d'un paiement
 */
const checkPaymentStatus = async (reference) => {
  if (process.env.NODE_ENV === 'development') {
    return { status: 'SUCCESS', paidAt: new Date() };
  }

  try {
    const response = await axios.get(`${MYNITA_BASE_URL}/payments/${reference}`, {
      headers: { 'X-API-Key': MYNITA_API_KEY, 'X-API-Secret': MYNITA_SECRET },
    });
    return { status: response.data.status, paidAt: response.data.paid_at };
  } catch (err) {
    console.error('[MyNita] Erreur vérification:', err.message);
    return { status: 'UNKNOWN' };
  }
};

/**
 * Valider la signature du webhook MyNita.
 * `rawBody` doit être le corps brut de la requête (Buffer/string), capturé
 * avant le parsing JSON (voir `verify` sur express.json() dans app.js) —
 * re-signer JSON.stringify(req.body) après reparsing ne reproduit pas
 * fidèlement les octets que MyNita a signés (ordre des clés, espaces...).
 */
const validateWebhookSignature = (rawBody, signature) => {
  if (!rawBody || !signature) return false;
  const crypto = require('crypto');
  const expected = crypto
    .createHmac('sha256', MYNITA_SECRET)
    .update(rawBody)
    .digest('hex');
  try {
    return crypto.timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(signature, 'hex'));
  } catch {
    return false;
  }
};

/**
 * Initier un transfert sortant (retrait chauffeur)
 * Envoie de l'argent vers le mobile money du chauffeur
 */
const initiateDisbursement = async ({ phone, amount, orderId, description }) => {
  if (process.env.NODE_ENV === 'development') {
    console.log(`[MyNita DEV] Retrait simulé: ${amount} FCFA vers ${phone} | Order: ${orderId}`);
    return {
      success: true,
      reference: `DEV-OUT-${Date.now()}`,
      orderId,
      status: 'SUCCESS',
      message: 'Retrait simulé avec succès',
    };
  }

  try {
    const response = await axios.post(`${MYNITA_BASE_URL}/disbursements/initiate`, {
      merchant_id: MYNITA_MERCHANT,
      phone_number: phone,
      amount,
      currency: 'XOF',
      order_id: orderId,
      description,
      callback_url: `${process.env.APP_URL}/api/v1/wallet/withdrawal/callback`,
    }, {
      headers: {
        'X-API-Key': MYNITA_API_KEY,
        'X-API-Secret': MYNITA_SECRET,
        'Content-Type': 'application/json',
      },
      timeout: 15000,
    });

    return {
      success: true,
      reference: response.data.reference,
      orderId: response.data.order_id,
      status: response.data.status,
      message: response.data.message,
    };
  } catch (err) {
    console.error('[MyNita] Erreur retrait:', err.response?.data || err.message);
    return {
      success: false,
      error: err.response?.data?.message || 'Erreur de connexion MyNita',
    };
  }
};

module.exports = {
  SUBSCRIPTION_PRICES,
  initiatePayment,
  checkPaymentStatus,
  validateWebhookSignature,
  initiateDisbursement,
};

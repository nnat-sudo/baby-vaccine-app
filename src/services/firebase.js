const admin = require('firebase-admin');
const logger = require('./logger');

let initialized = false;

function initFirebase() {
  if (initialized) return admin;

  try {
    const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
    admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
    initialized = true;
    logger.info('Firebase Admin SDK initialized');
  } catch (err) {
    logger.error('Firebase init failed', { error: err.message });
    process.exit(1);
  }

  return admin;
}

module.exports = { initFirebase, admin };

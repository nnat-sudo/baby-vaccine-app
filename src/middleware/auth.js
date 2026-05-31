const { admin } = require('../services/firebase');
const { query } = require('../db/pool');
const logger = require('../services/logger');

/**
 * Verify Firebase ID token and attach user info to req
 */
async function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing or invalid Authorization header' });
  }

  const token = authHeader.split('Bearer ')[1];

  try {
    const decoded = await admin.auth().verifyIdToken(token);
    req.firebaseUid = decoded.uid;
    req.email = decoded.email || null;

    // Optionally attach DB user row for convenience
    const result = await query(
      'SELECT id FROM users WHERE firebase_uid = $1',
      [decoded.uid]
    );
    req.dbUserId = result.rows[0]?.id || null;

    next();
  } catch (err) {
    logger.warn('Auth failed', { error: err.message });
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

/**
 * Ensure authenticated user owns the requested baby
 */
async function ownsBaby(req, res, next) {
  const { babyId } = req.params;
  if (!req.dbUserId) return res.status(401).json({ error: 'Not authenticated' });

  try {
    const result = await query(
      'SELECT id FROM babies WHERE id = $1 AND user_id = $2',
      [babyId, req.dbUserId]
    );
    if (!result.rows.length) {
      return res.status(403).json({ error: 'Access denied' });
    }
    next();
  } catch (err) {
    next(err);
  }
}

module.exports = { authenticate, ownsBaby };

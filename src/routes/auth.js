const router = require('express').Router();
const https = require('https');
const { admin } = require('../services/firebase');
const { query } = require('../db/pool');
const { authenticate } = require('../middleware/auth');
const logger = require('../services/logger');

/**
 * POST /api/auth/register
 * Called after Firebase login to upsert user in DB and store FCM token
 */
router.post('/register', authenticate, async (req, res, next) => {
  const { displayName, provider, fcmToken } = req.body;

  try {
    const result = await query(
      `INSERT INTO users (firebase_uid, email, display_name, provider, fcm_token)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (firebase_uid) DO UPDATE
         SET display_name = EXCLUDED.display_name,
             fcm_token    = EXCLUDED.fcm_token,
             updated_at   = NOW()
       RETURNING *`,
      [req.firebaseUid, req.email, displayName, provider || 'google', fcmToken]
    );

    logger.info('User registered/updated', { uid: req.firebaseUid, provider });
    res.json(result.rows[0]);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/auth/line-exchange
 * Accepts LINE access token → verifies with LINE API → returns Firebase custom token
 */
router.post('/line-exchange', async (req, res, next) => {
  const { lineAccessToken } = req.body;
  if (!lineAccessToken) return res.status(400).json({ error: 'lineAccessToken required' });

  try {
    // 1. Verify LINE access token and get profile
    const profile = await fetchLineProfile(lineAccessToken);

    // 2. Create Firebase custom token keyed by LINE user ID
    const firebaseToken = await admin.auth().createCustomToken(`line:${profile.userId}`, {
      lineUserId: profile.userId,
      displayName: profile.displayName,
      provider: 'line',
    });

    logger.info('LINE exchange success', { lineUserId: profile.userId });
    res.json({ customToken: firebaseToken, displayName: profile.displayName });
  } catch (err) {
    logger.error('LINE exchange failed', { error: err.message });
    res.status(401).json({ error: 'Invalid LINE access token' });
  }
});

/**
 * PUT /api/auth/fcm-token
 * Update FCM token (called when token refreshes)
 */
router.put('/fcm-token', authenticate, async (req, res, next) => {
  const { fcmToken } = req.body;
  if (!fcmToken) return res.status(400).json({ error: 'fcmToken required' });

  try {
    await query(
      'UPDATE users SET fcm_token = $1, updated_at = NOW() WHERE firebase_uid = $2',
      [fcmToken, req.firebaseUid]
    );
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

// ── Helpers ──────────────────────────────────────────────────────────────────
function fetchLineProfile(accessToken) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'api.line.me',
      path: '/v2/profile',
      method: 'GET',
      headers: { Authorization: `Bearer ${accessToken}` },
    };
    const req = https.request(options, (resp) => {
      let data = '';
      resp.on('data', (chunk) => (data += chunk));
      resp.on('end', () => {
        if (resp.statusCode !== 200) return reject(new Error('LINE API error: ' + resp.statusCode));
        resolve(JSON.parse(data));
      });
    });
    req.on('error', reject);
    req.end();
  });
}

module.exports = router;

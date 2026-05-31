const router = require('express').Router();
const { query } = require('../db/pool');
const { authenticate, ownsBaby } = require('../middleware/auth');
const logger = require('../services/logger');

// All baby routes require auth
router.use(authenticate);

/**
 * GET /api/babies
 */
router.get('/', async (req, res, next) => {
  if (!req.dbUserId) return res.json([]);
  try {
    const result = await query(
      'SELECT * FROM babies WHERE user_id = $1 ORDER BY created_at ASC',
      [req.dbUserId]
    );
    res.json(result.rows);
  } catch (err) { next(err); }
});

/**
 * POST /api/babies
 */
router.post('/', async (req, res, next) => {
  const { name, date_of_birth, gender, blood_type, allergies, avatar } = req.body;
  if (!name || !date_of_birth) {
    return res.status(400).json({ error: 'name and date_of_birth are required' });
  }
  try {
    // Ensure user exists
    let userResult = await query('SELECT id FROM users WHERE firebase_uid = $1', [req.firebaseUid]);
    if (!userResult.rows.length) {
      userResult = await query(
        'INSERT INTO users (firebase_uid, email) VALUES ($1, $2) RETURNING id',
        [req.firebaseUid, req.email]
      );
    }
    const userId = userResult.rows[0].id;

    const result = await query(
      `INSERT INTO babies (user_id, name, date_of_birth, gender, blood_type, allergies, avatar)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [userId, name, date_of_birth, gender, blood_type, allergies, avatar || '👶']
    );
    logger.info('Baby created', { babyId: result.rows[0].id, name });
    res.status(201).json(result.rows[0]);
  } catch (err) { next(err); }
});

/**
 * GET /api/babies/:babyId
 */
router.get('/:babyId', ownsBaby, async (req, res, next) => {
  try {
    const result = await query('SELECT * FROM babies WHERE id = $1', [req.params.babyId]);
    res.json(result.rows[0]);
  } catch (err) { next(err); }
});

/**
 * PUT /api/babies/:babyId
 */
router.put('/:babyId', ownsBaby, async (req, res, next) => {
  const { name, gender, blood_type, allergies, avatar } = req.body;
  try {
    const result = await query(
      `UPDATE babies SET name=$1, gender=$2, blood_type=$3, allergies=$4, avatar=$5, updated_at=NOW()
       WHERE id=$6 RETURNING *`,
      [name, gender, blood_type, allergies, avatar, req.params.babyId]
    );
    res.json(result.rows[0]);
  } catch (err) { next(err); }
});

/**
 * DELETE /api/babies/:babyId
 */
router.delete('/:babyId', ownsBaby, async (req, res, next) => {
  try {
    await query('DELETE FROM babies WHERE id = $1', [req.params.babyId]);
    logger.info('Baby deleted', { babyId: req.params.babyId });
    res.json({ success: true });
  } catch (err) { next(err); }
});

module.exports = router;

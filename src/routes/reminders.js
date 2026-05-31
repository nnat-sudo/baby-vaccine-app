const router = require('express').Router({ mergeParams: true });
const { query } = require('../db/pool');
const { authenticate, ownsBaby } = require('../middleware/auth');

router.use(authenticate, ownsBaby);

/**
 * GET /api/babies/:babyId/reminders
 */
router.get('/', async (req, res, next) => {
  try {
    const result = await query(
      `SELECT * FROM reminders
       WHERE baby_id = $1
       ORDER BY remind_date ASC`,
      [req.params.babyId]
    );
    res.json(result.rows);
  } catch (err) { next(err); }
});

/**
 * POST /api/babies/:babyId/reminders
 */
router.post('/', async (req, res, next) => {
  const { vaccine_id, remind_date, remind_time, days_before } = req.body;
  if (!vaccine_id || !remind_date) {
    return res.status(400).json({ error: 'vaccine_id and remind_date are required' });
  }
  try {
    // Upsert: one active reminder per baby+vaccine
    const result = await query(
      `INSERT INTO reminders (baby_id, vaccine_id, remind_date, remind_time, days_before)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (baby_id, vaccine_id) DO UPDATE
         SET remind_date = EXCLUDED.remind_date,
             remind_time = EXCLUDED.remind_time,
             days_before = EXCLUDED.days_before,
             is_sent     = FALSE
       RETURNING *`,
      [req.params.babyId, vaccine_id, remind_date, remind_time || '09:00', days_before || 7]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) { next(err); }
});

/**
 * DELETE /api/babies/:babyId/reminders/:reminderId
 */
router.delete('/:reminderId', async (req, res, next) => {
  try {
    await query(
      'DELETE FROM reminders WHERE id = $1 AND baby_id = $2',
      [req.params.reminderId, req.params.babyId]
    );
    res.json({ success: true });
  } catch (err) { next(err); }
});

module.exports = router;

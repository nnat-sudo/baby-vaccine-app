const router = require('express').Router({ mergeParams: true });
const { query } = require('../db/pool');
const { authenticate, ownsBaby } = require('../middleware/auth');

router.use(authenticate, ownsBaby);

/**
 * GET /api/babies/:babyId/records
 */
router.get('/', async (req, res, next) => {
  try {
    const result = await query(
      `SELECT * FROM vaccine_records
       WHERE baby_id = $1
       ORDER BY administered_date ASC`,
      [req.params.babyId]
    );
    res.json(result.rows);
  } catch (err) { next(err); }
});

/**
 * POST /api/babies/:babyId/records
 */
router.post('/', async (req, res, next) => {
  const { vaccine_id, administered_date, hospital, doctor_name, lot_number, notes } = req.body;
  if (!vaccine_id || !administered_date) {
    return res.status(400).json({ error: 'vaccine_id and administered_date are required' });
  }
  try {
    const result = await query(
      `INSERT INTO vaccine_records
         (baby_id, vaccine_id, administered_date, hospital, doctor_name, lot_number, notes)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (baby_id, vaccine_id) DO UPDATE
         SET administered_date = EXCLUDED.administered_date,
             hospital          = EXCLUDED.hospital,
             doctor_name       = EXCLUDED.doctor_name,
             lot_number        = EXCLUDED.lot_number,
             notes             = EXCLUDED.notes,
             updated_at        = NOW()
       RETURNING *`,
      [req.params.babyId, vaccine_id, administered_date, hospital, doctor_name, lot_number, notes]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) { next(err); }
});

/**
 * DELETE /api/babies/:babyId/records/:vaccineId
 */
router.delete('/:vaccineId', async (req, res, next) => {
  try {
    await query(
      'DELETE FROM vaccine_records WHERE baby_id = $1 AND vaccine_id = $2',
      [req.params.babyId, req.params.vaccineId]
    );
    res.json({ success: true });
  } catch (err) { next(err); }
});

module.exports = router;

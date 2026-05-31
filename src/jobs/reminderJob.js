const cron = require('node-cron');
const { query } = require('../db/pool');
const { sendVaccineReminder } = require('../services/fcm');
const logger = require('../services/logger');

// Vaccine display names map
const VACCINE_NAMES = {
  bcg: 'BCG', hepb1: 'HepB 1', hepb2: 'HepB 2', hepb3: 'HepB 3',
  dtpipv1: 'DTaP-IPV 1', dtpipv2: 'DTaP-IPV 2', dtpipv3: 'DTaP-IPV 3', dtpipv4: 'DTaP-IPV 4',
  hib1: 'Hib 1', hib2: 'Hib 2', hib3: 'Hib 3',
  pcv1: 'PCV 1', pcv2: 'PCV 2', pcv3: 'PCV 3',
  rv1: 'Rotavirus 1', rv2: 'Rotavirus 2',
  flu1: 'Influenza',
  mmr1: 'MMR 1', mmr2: 'MMR 2',
  var1: 'Varicella 1', var2: 'Varicella 2',
  hepa1: 'HepA 1', hepa2: 'HepA 2',
  ipv: 'IPV', jeb: 'JE', dtpipvb: 'DTaP Booster',
};

async function sendDailyReminders() {
  logger.info('[CRON] Starting daily vaccine reminder job');
  const today = new Date().toISOString().split('T')[0];

  try {
    const due = await query(`
      SELECT
        r.id          AS reminder_id,
        r.vaccine_id,
        r.days_before,
        b.name        AS baby_name,
        u.fcm_token,
        u.display_name AS parent_name
      FROM reminders r
      JOIN babies b ON b.id = r.baby_id
      JOIN users  u ON u.id = b.user_id
      WHERE r.remind_date = $1
        AND r.is_sent = FALSE
        AND u.fcm_token IS NOT NULL
    `, [today]);

    logger.info(`[CRON] Found ${due.rows.length} reminders to send`);

    const results = await Promise.allSettled(
      due.rows.map(async (row) => {
        const vaccineName = VACCINE_NAMES[row.vaccine_id] || row.vaccine_id;
        await sendVaccineReminder({
          fcmToken: row.fcm_token,
          babyName: row.baby_name,
          vaccineName,
          daysLeft: row.days_before,
        });
        await query('UPDATE reminders SET is_sent = TRUE WHERE id = $1', [row.reminder_id]);
        logger.info(`[CRON] Sent: ${row.baby_name} → ${vaccineName}`);
      })
    );

    const failed = results.filter(r => r.status === 'rejected');
    if (failed.length) {
      logger.warn(`[CRON] ${failed.length} reminders failed to send`);
    }

    logger.info(`[CRON] Done. Sent: ${results.length - failed.length}, Failed: ${failed.length}`);
  } catch (err) {
    logger.error('[CRON] Job failed', { error: err.message });
  }
}

function startReminderJob() {
  // Run daily at 08:00 ICT (01:00 UTC)
  cron.schedule('0 1 * * *', sendDailyReminders, {
    scheduled: true,
    timezone: 'Asia/Bangkok',
  });

  logger.info('[CRON] Vaccine reminder job scheduled (daily 08:00 ICT)');
}

module.exports = { startReminderJob, sendDailyReminders };

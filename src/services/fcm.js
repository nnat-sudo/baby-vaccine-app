const { admin } = require('./firebase');
const logger = require('./logger');

/**
 * Send a push notification to a single device
 */
async function sendPush({ token, title, body, data = {} }) {
  if (!token) {
    logger.warn('sendPush: no FCM token provided');
    return null;
  }

  const message = {
    token,
    notification: { title, body },
    data: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, String(v)])),
    android: {
      priority: 'high',
      notification: {
        channelId: 'vaccine_reminders',
        sound: 'default',
        icon: 'ic_syringe',
        color: '#6366F1',
      },
    },
    apns: {
      payload: { aps: { sound: 'default', badge: 1 } },
    },
  };

  try {
    const response = await admin.messaging().send(message);
    logger.info('FCM push sent', { messageId: response, title });
    return response;
  } catch (err) {
    logger.error('FCM push failed', { error: err.message, token: token.slice(0, 20) });
    throw err;
  }
}

/**
 * Send vaccine reminder notification
 */
async function sendVaccineReminder({ fcmToken, babyName, vaccineName, daysLeft }) {
  return sendPush({
    token: fcmToken,
    title: `💉 วัคซีน ${vaccineName} ของ ${babyName}`,
    body: daysLeft === 0
      ? `วันนี้ถึงกำหนดฉีดวัคซีน ${vaccineName} แล้ว!`
      : `อีก ${daysLeft} วันถึงกำหนดฉีดวัคซีน อย่าลืมนัดคุณหมอ!`,
    data: { type: 'VACCINE_REMINDER', vaccineName, babyName },
  });
}

module.exports = { sendPush, sendVaccineReminder };

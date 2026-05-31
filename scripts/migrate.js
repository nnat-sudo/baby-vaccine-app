require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

const SCHEMA = `
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS users (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  firebase_uid VARCHAR(128) UNIQUE NOT NULL,
  email        VARCHAR(255),
  display_name VARCHAR(255),
  provider     VARCHAR(50) DEFAULT 'google',
  fcm_token    TEXT,
  created_at   TIMESTAMPTZ DEFAULT NOW(),
  updated_at   TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_users_firebase_uid ON users(firebase_uid);

CREATE TABLE IF NOT EXISTS babies (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name          VARCHAR(255) NOT NULL,
  date_of_birth DATE NOT NULL,
  gender        VARCHAR(10),
  blood_type    VARCHAR(5),
  allergies     TEXT,
  avatar        VARCHAR(10) DEFAULT '👶',
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_babies_user_id ON babies(user_id);

CREATE TABLE IF NOT EXISTS vaccine_records (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  baby_id           UUID NOT NULL REFERENCES babies(id) ON DELETE CASCADE,
  vaccine_id        VARCHAR(50) NOT NULL,
  administered_date DATE NOT NULL,
  hospital          VARCHAR(255),
  doctor_name       VARCHAR(255),
  lot_number        VARCHAR(100),
  notes             TEXT,
  created_at        TIMESTAMPTZ DEFAULT NOW(),
  updated_at        TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(baby_id, vaccine_id)
);
CREATE INDEX IF NOT EXISTS idx_records_baby_id ON vaccine_records(baby_id);

CREATE TABLE IF NOT EXISTS reminders (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  baby_id     UUID NOT NULL REFERENCES babies(id) ON DELETE CASCADE,
  vaccine_id  VARCHAR(50) NOT NULL,
  remind_date DATE NOT NULL,
  remind_time TIME NOT NULL DEFAULT '09:00',
  days_before INT NOT NULL DEFAULT 7,
  is_sent     BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(baby_id, vaccine_id)
);
CREATE INDEX IF NOT EXISTS idx_reminders_remind_date ON reminders(remind_date) WHERE NOT is_sent;
`;

async function migrate() {
  const client = await pool.connect();
  try {
    console.log('🗄️  Running migration on Supabase...');
    await client.query(SCHEMA);
    console.log('✅ Migration complete!');
  } catch (err) {
    console.error('❌ Migration failed:', err.message);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

migrate();

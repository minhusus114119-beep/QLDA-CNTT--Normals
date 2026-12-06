/**
 * Cấu hình biến môi trường hệ thống (tự động đọc file .env nếu có)
 */

const fs = require('fs');
const path = require('path');

const envPath = path.join(__dirname, '../../.env');
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, 'utf-8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: parseInt(process.env.PORT || '3000', 10),
  DATABASE_URL: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/tour_booking_db',
  JWT_SECRET: process.env.JWT_SECRET || 'tour_booking_super_secret_jwt_key_2026',
  WEBHOOK_SECRET: process.env.WEBHOOK_SECRET || 'payos_webhook_secret_key_test_2026',
  CLAUDE_API_KEY: process.env.CLAUDE_API_KEY || '',
  GEMINI_API_KEY: process.env.GEMINI_API_KEY || ''
};

module.exports = env;

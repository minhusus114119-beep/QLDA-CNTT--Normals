/**
 * Cấu hình biến môi trường hệ thống
 */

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

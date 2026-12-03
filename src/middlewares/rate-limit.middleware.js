/**
 * Middleware Giới Hạn Tần Suất Gọi API (Rate Limiting cho Chatbot AI - Bảo mật Section 9)
 */

const requestBuckets = new Map();

function createRateLimiter({ windowMs = 60000, maxRequests = 40 } = {}) {
  return (req, res, next) => {
    const key = req.socket?.remoteAddress || 'local';
    const now = Date.now();
    const bucket = requestBuckets.get(key) || { count: 0, resetAt: now + windowMs };

    if (now > bucket.resetAt) {
      bucket.count = 0;
      bucket.resetAt = now + windowMs;
    }

    bucket.count += 1;
    requestBuckets.set(key, bucket);

    if (bucket.count > maxRequests) {
      res.status(429).json({
        status: 'error',
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Bạn gửi yêu cầu quá nhanh. Vui lòng thử lại sau ít phút.'
      });
      return false;
    }

    if (typeof next === 'function') next();
    return true;
  };
}

module.exports = { createRateLimiter };

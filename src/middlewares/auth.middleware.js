/**
 * Middleware Xác Thực JWT Chuẩn RFC 7519 (HMAC-SHA256) & Phân Quyền RBAC (AC-12)
 * Hỗ trợ 5 vai trò: GUEST, CUSTOMER, GUIDE, OPERATOR, ADMIN
 * Component Lead (API & Security): Nguyễn Đức Cường
 */

const crypto = require('crypto');
const env = require('../config/env');

function base64UrlEncode(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(String(input), 'utf-8');
  return buf.toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function base64UrlDecode(str) {
  let padded = String(str).replace(/-/g, '+').replace(/_/g, '/');
  while (padded.length % 4 !== 0) padded += '=';
  return Buffer.from(padded, 'base64').toString('utf-8');
}

function signHmacSha256(signingInput, secret) {
  const digest = crypto.createHmac('sha256', secret).update(signingInput).digest();
  return base64UrlEncode(digest);
}

function createToken(user, options = {}) {
  const secret = options.secret || env.JWT_SECRET;
  const expiresInSec = options.expiresInSec || 7 * 24 * 3600; // Mặc định 7 ngày
  const nowSec = Math.floor(Date.now() / 1000);

  const header = { alg: 'HS256', typ: 'JWT' };
  const payload = {
    id: user.id,
    email: user.email,
    role: user.role,
    fullName: user.fullName,
    guideId: user.guideId || null,
    iat: nowSec,
    exp: nowSec + expiresInSec
  };

  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signingInput = `${encodedHeader}.${encodedPayload}`;
  const signature = signHmacSha256(signingInput, secret);

  return `${signingInput}.${signature}`;
}

function verifyToken(token, options = {}) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [encodedHeader, encodedPayload, providedSig] = parts;
  const secret = options.secret || env.JWT_SECRET;

  try {
    const header = JSON.parse(base64UrlDecode(encodedHeader));
    if (header.alg !== 'HS256') return null;

    const expectedSig = signHmacSha256(`${encodedHeader}.${encodedPayload}`, secret);
    const sigBufA = Buffer.from(providedSig, 'utf-8');
    const sigBufB = Buffer.from(expectedSig, 'utf-8');
    if (sigBufA.length !== sigBufB.length || !crypto.timingSafeEqual(sigBufA, sigBufB)) {
      return null;
    }

    const payload = JSON.parse(base64UrlDecode(encodedPayload));
    const nowSec = Math.floor(Date.now() / 1000);
    if (typeof payload.exp === 'number' && payload.exp < nowSec) {
      return null;
    }
    if (!payload.role) return null;
    return payload;
  } catch {
    return null;
  }
}

function authMiddleware(req, res, next) {
  const authHeader = req.headers['authorization'];
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7).trim();
    const userPayload = verifyToken(token);
    if (userPayload) {
      req.user = userPayload;
    } else {
      req.invalidToken = true;
    }
  }
  if (!req.user) {
    req.user = { role: 'GUEST' };
  }
  next();
}

function requireAuth(req, res) {
  if (!req.user || req.user.role === 'GUEST') {
    res.status(401).json({
      status: 'error',
      code: 'UNAUTHORIZED',
      message: req.invalidToken
        ? 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại.'
        : 'Vui lòng đăng nhập để thực hiện thao tác này.'
    });
    return false;
  }
  return true;
}

function requireRole(allowedRoles = []) {
  return (req, res, next) => {
    if (!req.user || req.user.role === 'GUEST') {
      return res.status(403).json({
        status: 'error',
        code: 'FORBIDDEN',
        message: 'Bạn cần đăng nhập với vai trò phù hợp để truy cập tài nguyên này.'
      });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        status: 'error',
        code: 'FORBIDDEN',
        message: 'Bạn không có quyền truy cập vào tài nguyên này.'
      });
    }
    next();
  };
}

module.exports = {
  createToken,
  verifyToken,
  authMiddleware,
  requireAuth,
  requireRole
};

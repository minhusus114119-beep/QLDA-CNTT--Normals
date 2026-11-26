/**
 * Middleware Xác Thực & Phân Quyền (RBAC Guard - AC-12)
 * Hỗ trợ 5 vai trò: GUEST, CUSTOMER, GUIDE, OPERATOR, ADMIN
 */

const env = require('../config/env');
const UserModel = require('../models/user.model');

function createToken(user) {
  const payload = {
    id: user.id,
    email: user.email,
    role: user.role,
    fullName: user.fullName
  };
  return Buffer.from(JSON.stringify(payload)).toString('base64');
}

function verifyToken(token) {
  try {
    const raw = Buffer.from(token, 'base64').toString('utf-8');
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function authMiddleware(req, res, next) {
  const authHeader = req.headers['authorization'];
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7);
    const userPayload = verifyToken(token);
    if (userPayload) {
      req.user = userPayload;
    }
  }
  // Mặc định khách chưa đăng nhập là GUEST
  if (!req.user) {
    req.user = { role: 'GUEST' };
  }
  next();
}

function requireRole(allowedRoles = []) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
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
  requireRole
};

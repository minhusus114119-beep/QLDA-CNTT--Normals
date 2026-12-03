/**
 * Middleware Xác Thực & Phân Quyền (RBAC Guard - AC-12)
 * Hỗ trợ 5 vai trò: GUEST, CUSTOMER, GUIDE, OPERATOR, ADMIN
 */

function createToken(user) {
  const payload = {
    id: user.id,
    email: user.email,
    role: user.role,
    fullName: user.fullName,
    guideId: user.guideId || null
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
      message: 'Vui lòng đăng nhập để thực hiện thao tác này.'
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

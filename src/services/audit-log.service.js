/**
 * Dịch vụ Nhật Ký Truy Vết Bất Biến (Append-Only Hash-Chained Audit Log)
 * Đáp ứng Chương 5.1 (Bảo mật & Truy vết): Lưu nhật ký ai, lúc nào, thay đổi gì,
 * không thể sửa xóa và tự động ẩn thông tin nhạy cảm (mật khẩu, thẻ, CCCD).
 */

const crypto = require('crypto');
const db = require('../config/database');

const SENSITIVE_KEYS = new Set([
  'password',
  'passwordHash',
  'token',
  'cardNumber',
  'cvv',
  'secret',
  'apiKey'
]);

function maskPII(text = '') {
  if (!text) return '';
  return String(text)
    // Mask số điện thoại Việt Nam: giữ 3 số đầu và 2 số cuối (VD: 090***67)
    .replace(/(\+?84|0)(\d{2})[\s.-]?(\d{3,4})[\s.-]?(\d{2})(\d{2})\b/g, '$1$2***$5')
    // Mask email: m***h@email.com
    .replace(/\b([a-zA-Z0-9])[a-zA-Z0-9._%+-]*([a-zA-Z0-9])@([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})\b/g, '$1***$2@$3')
    // Mask chuỗi số thẻ / CCCD 12-16 chữ số
    .replace(/\b(\d{3})\d{6,10}(\d{3})\b/g, '$1******$2');
}

function sanitizeDetails(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  const clean = {};
  for (const [k, v] of Object.entries(obj)) {
    if (SENSITIVE_KEYS.has(k)) {
      clean[k] = '[REDACTED]';
    } else if (typeof v === 'string') {
      clean[k] = k.toLowerCase().includes('phone') || k.toLowerCase().includes('email') ? maskPII(v) : v;
    } else {
      clean[k] = v;
    }
  }
  return clean;
}

function computeEntryHash(payload) {
  const canonical = JSON.stringify({
    id: payload.id,
    timestamp: payload.timestamp,
    actorId: payload.actorId,
    actorRole: payload.actorRole,
    action: payload.action,
    targetType: payload.targetType,
    targetId: payload.targetId,
    summary: payload.summary,
    prevHash: payload.prevHash
  });
  return crypto.createHash('sha256').update(canonical).digest('hex');
}

const AuditLogService = {
  maskPII,

  record({ actor = {}, action, targetType, targetId = '', summary = '', details = null, ipAddress = '' }) {
    db.load();
    if (!Array.isArray(db.data.auditLogs)) {
      db.data.auditLogs = [];
    }

    const lastEntry = db.data.auditLogs[0];
    const prevHash = lastEntry ? lastEntry.entryHash : 'GENESIS_MAY_TRAVEL_2026';
    const entry = {
      id: `audit-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
      timestamp: new Date().toISOString(),
      actorId: actor?.id || 'guest',
      actorEmail: actor?.email ? maskPII(actor.email) : 'guest',
      actorRole: actor?.role || 'GUEST',
      action: action || 'UNKNOWN_ACTION',
      targetType: targetType || 'SYSTEM',
      targetId: String(targetId || ''),
      summary: maskPII(summary),
      details: details ? sanitizeDetails(details) : null,
      ipAddress: ipAddress || '127.0.0.1',
      prevHash
    };
    entry.entryHash = computeEntryHash(entry);

    // Append-only (mới nhất ở đầu danh sách, giới hạn tối đa 1000 bản ghi gần nhất)
    db.data.auditLogs.unshift(entry);
    if (db.data.auditLogs.length > 1000) {
      db.data.auditLogs = db.data.auditLogs.slice(0, 1000);
    }
    db.save();
    return Object.freeze({ ...entry });
  },

  list({ limit = 100, action = null, actorRole = null } = {}) {
    db.load();
    let logs = [...(db.data.auditLogs || [])];
    if (action) logs = logs.filter(l => l.action === action);
    if (actorRole) logs = logs.filter(l => l.actorRole === actorRole);
    return logs.slice(0, Math.min(Number(limit) || 100, 500));
  },

  verifyIntegrity() {
    db.load();
    const logs = [...(db.data.auditLogs || [])];
    if (logs.length === 0) return { valid: true, checkedCount: 0 };

    // Kiểm tra ngược từ bản ghi cũ nhất tới mới nhất trong cửa sổ lưu trữ
    for (let i = logs.length - 1; i >= 0; i--) {
      const item = logs[i];
      const expectedHash = computeEntryHash(item);
      if (expectedHash !== item.entryHash) {
        return { valid: false, brokenAtId: item.id, reason: 'HASH_MISMATCH' };
      }
      if (i < logs.length - 1) {
        const older = logs[i + 1];
        if (item.prevHash !== older.entryHash) {
          return { valid: false, brokenAtId: item.id, reason: 'CHAIN_LINK_BROKEN' };
        }
      }
    }
    return { valid: true, checkedCount: logs.length };
  }
};

module.exports = AuditLogService;

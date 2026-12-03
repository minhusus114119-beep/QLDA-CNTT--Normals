/**
 * Model Người Dùng & Quản trị Tài khoản (User Model)
 */

const db = require('../config/database');
const crypto = require('crypto');

function hashPassword(password) {
  return crypto.createHash('sha256').update(password).digest('hex');
}

const UserModel = {
  findAllSafe() {
    db.load();
    return (db.data.users || []).map(({ passwordHash, ...safe }) => safe);
  },

  findByEmail(email) {
    db.load();
    return (db.data.users || []).find(u => u.email.toLowerCase() === email.toLowerCase());
  },

  findById(id) {
    db.load();
    return (db.data.users || []).find(u => u.id === id);
  },

  create(userData) {
    db.load();
    const newUser = {
      id: `usr-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      email: userData.email,
      passwordHash: hashPassword(userData.password),
      fullName: userData.fullName,
      phone: userData.phone,
      role: userData.role || 'CUSTOMER',
      guideId: userData.guideId || null,
      createdAt: new Date().toISOString()
    };
    db.data.users.push(newUser);

    if (newUser.role === 'GUIDE' && !newUser.guideId) {
      const gid = `guide-${Date.now()}`;
      newUser.guideId = gid;
      db.data.guides.push({
        id: gid,
        code: `HDV00${db.data.guides.length + 1}`,
        userId: newUser.id,
        fullName: newUser.fullName,
        routes: userData.routes || 'Tất cả tuyến',
        languages: ['Việt'],
        tripsPerMonth: 0,
        phone: newUser.phone,
        rating: 5.0
      });
    }

    db.save();
    return newUser;
  },

  updateRole(id, role) {
    db.load();
    const user = (db.data.users || []).find(u => u.id === id);
    if (!user) return null;
    user.role = role;
    user.updatedAt = new Date().toISOString();
    db.save();
    const { passwordHash, ...safe } = user;
    return safe;
  },

  verifyPassword(user, password) {
    return user.passwordHash === hashPassword(password);
  }
};

module.exports = UserModel;

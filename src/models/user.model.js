/**
 * Model Người Dùng & Quản trị Tài khoản (User Model)
 */

const db = require('../config/database');
const crypto = require('crypto');

function hashPassword(password) {
  return crypto.createHash('sha256').update(password).digest('hex');
}

const UserModel = {
  findByEmail(email) {
    db.load();
    return db.data.users.find(u => u.email.toLowerCase() === email.toLowerCase());
  },

  findById(id) {
    db.load();
    return db.data.users.find(u => u.id === id);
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
      createdAt: new Date().toISOString()
    };
    db.data.users.push(newUser);
    db.save();
    return newUser;
  },

  verifyPassword(user, password) {
    return user.passwordHash === hashPassword(password);
  }
};

module.exports = UserModel;

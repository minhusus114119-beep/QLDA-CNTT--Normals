/**
 * Model Người Dùng & Quản trị Tài khoản (User Model)
 * Hỗ trợ hồ sơ cá nhân (ảnh đại diện, SĐT, địa chỉ, ngày sinh, giới tính) & đồng bộ Supabase qua PrismaClient
 */

const db = require('../config/database');
const env = require('../config/env');
const crypto = require('crypto');

let prismaInstance = null;
let prismaUnavailable = false;

function getPrisma() {
  if (prismaUnavailable || process.env.SKIP_SUPABASE_SYNC === '1') return null;
  if (!env.DATABASE_URL || env.DATABASE_URL.includes('localhost:5432/tour_booking_db')) return null;
  if (!prismaInstance) {
    try {
      const { PrismaClient } = require('@prisma/client');
      prismaInstance = new PrismaClient();
    } catch {
      prismaUnavailable = true;
      return null;
    }
  }
  return prismaInstance;
}

function hashPassword(password) {
  return crypto.createHash('sha256').update(password).digest('hex');
}

function toSafeUser(user) {
  if (!user) return null;
  const { passwordHash, ...safe } = user;
  return {
    id: safe.id,
    email: safe.email,
    fullName: safe.fullName,
    phone: safe.phone || '',
    avatarUrl: safe.avatarUrl || '',
    address: safe.address || '',
    dateOfBirth: safe.dateOfBirth || '',
    gender: safe.gender || '',
    role: safe.role || 'CUSTOMER',
    guideId: safe.guideId || null,
    createdAt: safe.createdAt,
    updatedAt: safe.updatedAt || null
  };
}

function mergeSupabaseUserIntoStore(remoteUser) {
  if (!remoteUser) return;
  db.load();
  db.data.users = db.data.users || [];
  const normalized = {
    id: remoteUser.id,
    email: remoteUser.email,
    passwordHash: remoteUser.passwordHash,
    fullName: remoteUser.fullName,
    phone: remoteUser.phone || '',
    avatarUrl: remoteUser.avatarUrl || '',
    address: remoteUser.address || '',
    dateOfBirth: remoteUser.dateOfBirth || '',
    gender: remoteUser.gender || '',
    role: remoteUser.role,
    guideId: remoteUser.guideId || null,
    createdAt: remoteUser.createdAt instanceof Date ? remoteUser.createdAt.toISOString() : remoteUser.createdAt,
    updatedAt: remoteUser.updatedAt instanceof Date ? remoteUser.updatedAt.toISOString() : remoteUser.updatedAt
  };
  const idx = db.data.users.findIndex(u => u.id === remoteUser.id || u.email.toLowerCase() === remoteUser.email.toLowerCase());
  if (idx >= 0) {
    db.data.users[idx] = { ...db.data.users[idx], ...normalized };
  } else {
    db.data.users.push(normalized);
  }
  db.save();
  return normalized;
}

async function upsertUserToSupabase(user) {
  const prisma = getPrisma();
  if (!prisma || !user) return;
  try {
    await prisma.user.upsert({
      where: { id: user.id },
      update: {
        email: user.email,
        passwordHash: user.passwordHash,
        fullName: user.fullName,
        phone: user.phone || '',
        avatarUrl: user.avatarUrl || null,
        address: user.address || null,
        dateOfBirth: user.dateOfBirth || null,
        gender: user.gender || null,
        guideId: user.guideId || null,
        role: user.role || 'CUSTOMER'
      },
      create: {
        id: user.id,
        email: user.email,
        passwordHash: user.passwordHash,
        fullName: user.fullName,
        phone: user.phone || '',
        avatarUrl: user.avatarUrl || null,
        address: user.address || null,
        dateOfBirth: user.dateOfBirth || null,
        gender: user.gender || null,
        guideId: user.guideId || null,
        role: user.role || 'CUSTOMER'
      }
    });
  } catch (err) {
    console.warn('[Supabase User Sync]', err.message);
  }
}

const UserModel = {
  toSafeUser,

  findAllSafe() {
    db.load();
    return (db.data.users || []).map(toSafeUser);
  },

  findByEmail(email) {
    db.load();
    return (db.data.users || []).find(u => u.email.toLowerCase() === String(email || '').toLowerCase());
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
      phone: userData.phone || '',
      avatarUrl: userData.avatarUrl || '',
      address: userData.address || '',
      dateOfBirth: userData.dateOfBirth || '',
      gender: userData.gender || '',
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

  updateProfile(id, fields = {}) {
    db.load();
    const user = (db.data.users || []).find(u => u.id === id);
    if (!user) return null;

    if (fields.fullName !== undefined && String(fields.fullName).trim()) {
      user.fullName = String(fields.fullName).trim();
    }
    if (fields.phone !== undefined) user.phone = String(fields.phone).trim();
    if (fields.address !== undefined) user.address = String(fields.address).trim();
    if (fields.dateOfBirth !== undefined) user.dateOfBirth = String(fields.dateOfBirth).trim();
    if (fields.gender !== undefined) user.gender = String(fields.gender).trim();
    if (fields.avatarUrl !== undefined) user.avatarUrl = String(fields.avatarUrl).trim();
    user.updatedAt = new Date().toISOString();

    db.save();
    return toSafeUser(user);
  },

  updateByAdmin(id, fields = {}) {
    db.load();
    const user = (db.data.users || []).find(u => u.id === id);
    if (!user) return null;

    if (fields.email !== undefined && String(fields.email).trim()) {
      const nextEmail = String(fields.email).trim();
      const dup = (db.data.users || []).find(
        u => u.id !== id && u.email.toLowerCase() === nextEmail.toLowerCase()
      );
      if (dup) {
        const err = new Error('EMAIL_EXISTS');
        throw err;
      }
      user.email = nextEmail;
    }
    if (fields.fullName !== undefined && String(fields.fullName).trim()) {
      user.fullName = String(fields.fullName).trim();
    }
    if (fields.phone !== undefined) user.phone = String(fields.phone).trim();
    if (fields.address !== undefined) user.address = String(fields.address).trim();
    if (fields.dateOfBirth !== undefined) user.dateOfBirth = String(fields.dateOfBirth).trim();
    if (fields.gender !== undefined) user.gender = String(fields.gender).trim();
    if (fields.avatarUrl !== undefined) user.avatarUrl = String(fields.avatarUrl).trim();
    if (fields.role !== undefined && ['CUSTOMER', 'GUIDE', 'OPERATOR', 'ADMIN'].includes(fields.role)) {
      user.role = fields.role;
    }
    if (fields.password !== undefined && String(fields.password).length >= 6) {
      user.passwordHash = hashPassword(String(fields.password));
    }
    user.updatedAt = new Date().toISOString();

    db.save();
    return toSafeUser(user);
  },

  updateRole(id, role) {
    return this.updateByAdmin(id, { role });
  },

  verifyPassword(user, password) {
    return user.passwordHash === hashPassword(password);
  },

  async syncWithSupabase() {
    const prisma = getPrisma();
    if (!prisma) return false;
    try {
      db.load();
      const remoteUsers = await prisma.user.findMany();
      const remoteByEmail = new Map(remoteUsers.map(u => [u.email.toLowerCase(), u]));
      for (const ru of remoteUsers) {
        mergeSupabaseUserIntoStore(ru);
      }
      for (const lu of db.data.users || []) {
        if (!remoteByEmail.has(lu.email.toLowerCase())) {
          await upsertUserToSupabase(lu);
        }
      }
      return true;
    } catch (err) {
      console.warn('[Supabase Initial Sync]', err.message);
      return false;
    }
  },

  async findAllSafeAsync() {
    const prisma = getPrisma();
    if (prisma) {
      try {
        const remote = await prisma.user.findMany({ orderBy: { createdAt: 'asc' } });
        if (remote.length > 0) {
          remote.forEach(mergeSupabaseUserIntoStore);
          return remote.map(toSafeUser);
        }
      } catch (err) {
        console.warn('[Supabase findAllSafeAsync]', err.message);
      }
    }
    return this.findAllSafe();
  },

  async findByEmailAsync(email) {
    const prisma = getPrisma();
    if (prisma && email) {
      try {
        const ru = await prisma.user.findFirst({
          where: { email: { equals: String(email).trim(), mode: 'insensitive' } }
        });
        if (ru) return mergeSupabaseUserIntoStore(ru);
      } catch (err) {
        console.warn('[Supabase findByEmailAsync]', err.message);
      }
    }
    return this.findByEmail(email);
  },

  async findByIdAsync(id) {
    const prisma = getPrisma();
    if (prisma && id) {
      try {
        const ru = await prisma.user.findUnique({ where: { id } });
        if (ru) return mergeSupabaseUserIntoStore(ru);
      } catch (err) {
        console.warn('[Supabase findByIdAsync]', err.message);
      }
    }
    return this.findById(id);
  },

  async createAsync(userData) {
    const created = this.create(userData);
    await upsertUserToSupabase(created);
    return created;
  },

  async updateProfileAsync(id, fields) {
    const safe = this.updateProfile(id, fields);
    if (!safe) return null;
    const raw = this.findById(id);
    await upsertUserToSupabase(raw);
    return safe;
  },

  async updateByAdminAsync(id, fields) {
    const safe = this.updateByAdmin(id, fields);
    if (!safe) return null;
    const raw = this.findById(id);
    await upsertUserToSupabase(raw);
    return safe;
  }
};

module.exports = UserModel;

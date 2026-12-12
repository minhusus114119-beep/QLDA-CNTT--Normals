/**
 * CLI Script: Khởi tạo dữ liệu mẫu chuẩn & đồng bộ toàn bộ 11 bảng lên Supabase Cloud
 * Chạy bằng lệnh: npm.cmd run db:sync  (hoặc node src/seed/supabase-sync.js)
 */

require('../config/env');
const db = require('../config/database');
const { runSeed } = require('./seed');
const UserModel = require('../models/user.model');
const { syncAllToSupabase, getPrismaClient } = require('../services/supabase-sync.service');

async function main() {
  console.log('===============================================================');
  console.log(' ĐỒNG BỘ CƠ SỞ DỮ LIỆU 11 BẢNG LÊN SUPABASE CLOUD (PRISMA ORM)');
  console.log('===============================================================');

  db.load();
  if (!db.data.tours || db.data.tours.length === 0 || !db.data.users?.some(u => u.id === 'usr-guide-04')) {
    runSeed();
  }
  await UserModel.syncWithSupabase();

  const result = await syncAllToSupabase();
  if (!result.synced) {
    console.error('[CẢNH BÁO] Không thể đồng bộ Supabase:', result.reason);
    process.exit(1);
  }

  console.log('\n[THÀNH CÔNG] Toàn bộ 11 bảng trên Supabase đã được đồng bộ:');
  console.table(result.counts);

  const prisma = getPrismaClient();
  if (prisma) await prisma.$disconnect();
}

main().catch(err => {
  console.error('Lỗi đồng bộ Supabase:', err);
  process.exit(1);
});

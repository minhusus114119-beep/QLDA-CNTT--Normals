/**
 * Tầng Quản lý Cơ Sở Dữ Liệu & Giao Dịch (Database Layer & Interactive Transactions)
 * Sử dụng Mutex Lock nối tiếp các Transaction để đảm bảo tuyệt đối Zero Overbooking
 */

const fs = require('fs');
const path = require('path');

const DB_STORE_PATH = path.join(__dirname, '../../data_store.json');

class DatabaseStore {
  constructor() {
    this.data = {
      users: [],
      tours: [],
      departures: [],
      bookings: [],
      payments: [],
      guides: [],
      guideAssignments: [],
      customTourRequests: [],
      blogPosts: [],
      refundPolicies: [],
      emailLogs: [],
      notifications: []
    };
    this._txQueue = Promise.resolve();
    this.load();
  }

  load() {
    if (fs.existsSync(DB_STORE_PATH)) {
      try {
        const raw = fs.readFileSync(DB_STORE_PATH, 'utf-8');
        const parsed = JSON.parse(raw);
        this.data = { emailLogs: [], notifications: [], ...parsed };
      } catch {
        // Fallback if corrupted
      }
    }
  }

  save() {
    try {
      fs.writeFileSync(DB_STORE_PATH, JSON.stringify(this.data, null, 2), 'utf-8');
    } catch (e) {
      console.error('Lỗi lưu CSDL cục bộ:', e.message);
    }
  }

  /**
   * Mô phỏng Prisma Interactive Transaction với hàng đợi khóa độc quyền (Row/Store Lock)
   */
  transaction(fn) {
    const run = async () => {
      this.load();
      try {
        const result = await fn(this);
        this.save();
        return result;
      } catch (err) {
        this.load();
        throw err;
      }
    };

    const next = this._txQueue.then(run, run);
    this._txQueue = next.catch(() => {});
    return next;
  }
}

const db = new DatabaseStore();

module.exports = db;

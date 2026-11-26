/**
 * Máy Chủ Ứng Dụng Web & API (Application Server)
 * Tích hợp toàn bộ Routes MVC, Tác vụ quét nền tự động nhả chỗ và Static Web Views
 */

const http = require('http');
const url = require('url');
const fs = require('fs');
const path = require('path');

const env = require('./config/env');
const db = require('./config/database');
const { authMiddleware, createToken } = require('./middlewares/auth.middleware');
const TourController = require('./controllers/tour.controller');
const BookingController = require('./controllers/booking.controller');
const PaymentController = require('./controllers/payment.controller');
const GuideController = require('./controllers/guide.controller');
const ReportController = require('./controllers/report.controller');
const ChatbotController = require('./controllers/chatbot.controller');
const UserModel = require('./models/user.model');
const { expirePendingHolds, BookingStatus } = require('./services/booking.service');

// Đảm bảo dữ liệu ban đầu
const seedModule = require('./seed/seed');
if (db.data.tours.length === 0) {
  seedModule.runSeed();
}

// 1. Tác vụ định kỳ (Background Cron): Quét và tự động nhả các chỗ quá hạn 15 phút (BR-02)
setInterval(() => {
  db.load();
  const now = new Date();
  const beforeCount = db.data.bookings.filter(b => b.status === BookingStatus.PENDING_HOLD).length;
  
  db.data.bookings = expirePendingHolds(db.data.bookings, now);
  const afterCount = db.data.bookings.filter(b => b.status === BookingStatus.PENDING_HOLD).length;

  if (beforeCount !== afterCount) {
    db.save();
    console.log(`[CRON] Đã tự động giải phóng ${beforeCount - afterCount} đơn giữ chỗ quá hạn 15 phút.`);
  }
}, 30000); // Quét mỗi 30 giây

// Helper parse JSON body
function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch (e) {
        resolve({});
      }
    });
    req.on('error', reject);
  });
}

// Helper send JSON
function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-signature'
  });
  res.end(JSON.stringify(data));
}

// Helper send File
function serveStaticFile(res, filePath, contentType) {
  if (fs.existsSync(filePath)) {
    res.writeHead(200, { 'Content-Type': contentType });
    fs.createReadStream(filePath).pipe(res);
  } else {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('404 Not Found');
  }
}

const server = http.createServer(async (req, res) => {
  const parsedUrl = url.parse(req.url, true);
  const pathname = parsedUrl.pathname;
  const method = req.method;

  // CORS preflight
  if (method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-signature'
    });
    return res.end();
  }

  // Parse Body
  req.body = await parseBody(req);
  req.query = parsedUrl.query;
  req.params = {};

  // Mock res methods for controllers
  res.json = (data) => sendJson(res, 200, data);
  res.status = (code) => ({
    json: (data) => sendJson(res, code, data)
  });

  // Auth Middleware
  authMiddleware(req, res, () => {});

  // API Routing
  try {
    // 1. Auth Login
    if (pathname === '/api/auth/login' && method === 'POST') {
      const { email, password } = req.body;
      const user = UserModel.findByEmail(email);
      if (!user || !UserModel.verifyPassword(user, password)) {
        return res.status(401).json({ status: 'error', message: 'Email hoặc mật khẩu không chính xác.' });
      }
      const token = createToken(user);
      return res.json({
        status: 'success',
        data: {
          token,
          user: { id: user.id, email: user.email, fullName: user.fullName, role: user.role }
        }
      });
    }

    // 2. Tours
    if (pathname === '/api/tours' && method === 'GET') {
      return TourController.list(req, res);
    }
    if (pathname.startsWith('/api/tours/') && method === 'GET') {
      req.params.id = pathname.split('/')[3];
      return TourController.detail(req, res);
    }
    if (pathname === '/api/tours' && method === 'POST') {
      return TourController.create(req, res);
    }
    if (pathname === '/api/departures' && method === 'POST') {
      return TourController.createDeparture(req, res);
    }

    // 3. Bookings
    if (pathname === '/api/bookings/hold' && method === 'POST') {
      return BookingController.createHold(req, res);
    }
    if (pathname === '/api/bookings' && method === 'GET') {
      return BookingController.list(req, res);
    }
    if (pathname.startsWith('/api/bookings/') && pathname.endsWith('/cancel') && method === 'POST') {
      req.params.id = pathname.split('/')[3];
      return BookingController.cancel(req, res);
    }
    if (pathname.startsWith('/api/bookings/') && method === 'GET') {
      req.params.id = pathname.split('/')[3];
      return BookingController.detail(req, res);
    }

    // 4. Payments
    if (pathname === '/api/payments/checkout' && method === 'POST') {
      return PaymentController.createCheckout(req, res);
    }
    if (pathname === '/api/payments/webhook' && method === 'POST') {
      return PaymentController.webhook(req, res);
    }

    // 5. Guides
    if (pathname === '/api/guides' && method === 'GET') {
      return GuideController.list(req, res);
    }
    if (pathname === '/api/guides/assign' && method === 'POST') {
      return GuideController.assign(req, res);
    }
    if (pathname === '/api/guides/schedule' && method === 'GET') {
      return GuideController.schedule(req, res);
    }

    // 6. Reports & Dashboard
    if (pathname === '/api/reports/dashboard' && method === 'GET') {
      return ReportController.dashboard(req, res);
    }

    // 7. Chatbot AI
    if (pathname === '/api/chatbot/message' && method === 'POST') {
      return ChatbotController.message(req, res);
    }

    // Static Web Views
    const publicDir = path.join(__dirname, '../public');
    if (pathname === '/' || pathname === '/index.html') {
      return serveStaticFile(res, path.join(publicDir, 'index.html'), 'text/html; charset=utf-8');
    }

    // Static files
    const potentialFile = path.join(publicDir, pathname);
    if (fs.existsSync(potentialFile) && fs.statSync(potentialFile).isFile()) {
      const ext = path.extname(potentialFile);
      const mimeTypes = {
        '.html': 'text/html; charset=utf-8',
        '.js': 'application/javascript; charset=utf-8',
        '.css': 'text/css; charset=utf-8',
        '.json': 'application/json; charset=utf-8',
        '.png': 'image/png',
        '.jpg': 'image/jpeg'
      };
      return serveStaticFile(res, potentialFile, mimeTypes[ext] || 'text/plain');
    }

    // Fallback 404
    return res.status(404).json({ status: 'error', message: 'API Endpoint không tồn tại.' });
  } catch (err) {
    console.error('Server error:', err);
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

const PORT = env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`================================================================`);
  console.log(` HỆ THỐNG BÁN TOUR ONLINE + CHATBOT AI ĐANG CHẠY!`);
  console.log(` Truy cập ứng dụng tại: http://localhost:${PORT}`);
  console.log(` Cấu trúc kiến trúc: MVC (Model - View - Controller)`);
  console.log(`================================================================`);
});

module.exports = server;

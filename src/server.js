/**
 * Máy Chủ Ứng Dụng Web & API (Application Server - Kiến Trúc MVC + RBAC 5 Vai Trò)
 */

const http = require('http');
const url = require('url');
const fs = require('fs');
const path = require('path');

const env = require('./config/env');
const db = require('./config/database');
const { authMiddleware, createToken, requireAuth, requireRole } = require('./middlewares/auth.middleware');
const { createRateLimiter } = require('./middlewares/rate-limit.middleware');
const chatbotRateLimiter = createRateLimiter({ windowMs: 60000, maxRequests: 60 });

const TourController = require('./controllers/tour.controller');
const BookingController = require('./controllers/booking.controller');
const PaymentController = require('./controllers/payment.controller');
const GuideController = require('./controllers/guide.controller');
const ReportController = require('./controllers/report.controller');
const ChatbotController = require('./controllers/chatbot.controller');
const CustomTourController = require('./controllers/custom-tour.controller');
const BlogController = require('./controllers/blog.controller');
const UserModel = require('./models/user.model');
const { expirePendingHolds, BookingStatus } = require('./services/booking.service');
const SupabaseSync = require('./services/supabase-sync.service');
const AuditLogService = require('./services/audit-log.service');
const ragKnowledge = require('./services/rag-knowledge.service');
const { getOpenApiSpec, renderSwaggerHtml } = require('./services/openapi.service');

// Đảm bảo dữ liệu mẫu Mây đầy đủ (bao gồm tuyến TP.HCM - Nha Trang, bản đồ trạm dừng & thông báo)
const seedModule = require('./seed/seed');
if (
  !db.data.tours ||
  db.data.tours.length === 0 ||
  !db.data.blogPosts ||
  db.data.blogPosts.length === 0 ||
  !db.data.tours.some(t => t.id === 'tour-nhatrang-bienxanh' && t.routeMap) ||
  !Array.isArray(db.data.notifications)
) {
  seedModule.runSeed();
} else if (!db.data.tours.every(t => t.routeMap?.trafficSegments?.length)) {
  const ntTour = db.data.tours.find(t => t.id === 'tour-nhatrang-bienxanh');
  if (ntTour && ntTour.routeMap && !ntTour.routeMap.trafficSegments) {
    ntTour.routeMap.isFixedRoute = true;
    ntTour.routeMap.routeName = 'Tuyến cố định: BX Miền Đông Mới → Cao tốc LT–DG → Phan Thiết → Vĩnh Hảo → Cam Lâm → Nha Trang';
    ntTour.routeMap.polyline = [
      [10.8794, 106.8143], [10.8350, 106.8850], [10.7850, 107.0150],
      [10.9460, 107.1450], [10.9280, 107.5200], [10.9804, 108.1120],
      [11.2150, 108.4850], [11.5640, 108.8900], [11.9214, 109.1591],
      [12.1150, 109.1680], [12.2388, 109.1967]
    ];
    ntTour.routeMap.trafficSegments = [
      { id: 'seg-nt-1', name: 'BX Miền Đông Mới → Nút giao Long Thành', status: 'JAM', label: 'Kẹt xe', speedKmh: 25, delayMinutes: 15, coords: [[10.8794, 106.8143], [10.8350, 106.8850], [10.7850, 107.0150]] },
      { id: 'seg-nt-2', name: 'Cao tốc Long Thành – Dầu Giây → Phan Thiết', status: 'CLEAR', label: 'Không kẹt xe', speedKmh: 90, delayMinutes: 0, coords: [[10.7850, 107.0150], [10.9460, 107.1450], [10.9280, 107.5200], [10.9804, 108.1120]] },
      { id: 'seg-nt-3', name: 'Cao tốc Vĩnh Hảo – Cam Lâm → Trạm Cam Ranh', status: 'CLEAR', label: 'Không kẹt xe', speedKmh: 85, delayMinutes: 0, coords: [[10.9804, 108.1120], [11.2150, 108.4850], [11.5640, 108.8900], [11.9214, 109.1591]] },
      { id: 'seg-nt-4', name: 'Cửa ngõ Cam Ranh → BX Phía Nam Nha Trang', status: 'MODERATE', label: 'Có thể kẹt xe', speedKmh: 40, delayMinutes: 8, coords: [[11.9214, 109.1591], [12.1150, 109.1680], [12.2388, 109.1967]] }
    ];
  }
  seedModule.ensureRouteTrafficMetadata(db.data.tours);
  db.save();
}
UserModel.syncWithSupabase()
  .then(() => SupabaseSync.syncAllToSupabase())
  .catch(() => {});
ragKnowledge.ensureFreshIndex();

// Tác vụ định kỳ (Cron): Quét và tự động nhả chỗ quá hạn 15 phút (BR-02)
const cronTimer = setInterval(() => {
  db.load();
  const now = new Date();
  const beforeCount = (db.data.bookings || []).filter(b => b.status === BookingStatus.PENDING_HOLD).length;

  db.data.bookings = expirePendingHolds(db.data.bookings || [], now);
  const afterCount = db.data.bookings.filter(b => b.status === BookingStatus.PENDING_HOLD).length;

  if (beforeCount !== afterCount) {
    db.save();
    console.log(`[CRON] Đã tự động giải phóng ${beforeCount - afterCount} đơn giữ chỗ quá hạn 15 phút.`);
  }
}, 30000);
cronTimer.unref();

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch {
        resolve({});
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-signature',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
    'Referrer-Policy': 'strict-origin-when-cross-origin'
  });
  res.end(JSON.stringify(data));
}

function checkRole(req, res, roles) {
  let blocked = false;
  requireRole(roles)(req, {
    status: (code) => ({
      json: (payload) => {
        blocked = true;
        sendJson(res, code, payload);
      }
    })
  }, () => {});
  return !blocked;
}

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

  if (method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-signature'
    });
    return res.end();
  }

  req.body = await parseBody(req);
  req.query = parsedUrl.query;
  req.params = {};

  res.json = (data) => sendJson(res, 200, data);
  res.status = (code) => ({
    json: (data) => sendJson(res, code, data)
  });

  authMiddleware(req, res, () => {});

  try {
    // 0. Healthcheck & Tài liệu OpenAPI 3.0 (Tech Lead / DevOps & API - Cường)
    if (pathname === '/api/health' && method === 'GET') {
      const dbHealth = await SupabaseSync.checkSupabaseHealth();
      return res.json({
        status: 'success',
        data: {
          service: 'may-travel-mvc-server',
          version: '1.2.0',
          uptimeSec: Math.round(process.uptime()),
          timestamp: new Date().toISOString(),
          jwtAlgorithm: 'HS256',
          database: dbHealth,
          rag: ragKnowledge.getStats()
        }
      });
    }

    if (pathname === '/api/openapi.json' && method === 'GET') {
      const host = req.headers.host || `localhost:${env.PORT || 3000}`;
      const proto = req.headers['x-forwarded-proto'] || 'http';
      return res.json(getOpenApiSpec(`${proto}://${host}`));
    }

    if (pathname === '/api/docs' && method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(renderSwaggerHtml());
    }

    if (pathname === '/api/audit-logs' && method === 'GET') {
      if (!checkRole(req, res, ['ADMIN'])) return;
      return res.json({
        status: 'success',
        data: {
          integrity: AuditLogService.verifyIntegrity(),
          logs: AuditLogService.list(req.query || {})
        }
      });
    }

    // 1. Auth (Đăng nhập theo từng cổng, Đăng ký khách, Hồ sơ cá nhân, Kiểm tra phiên)
    if (pathname === '/api/auth/login' && method === 'POST') {
      const { email, password, expectedPortal } = req.body;
      const user = await UserModel.findByEmailAsync(email || '');
      if (!user || !UserModel.verifyPassword(user, password || '')) {
        return res.status(401).json({ status: 'error', message: 'Email hoặc mật khẩu không chính xác.' });
      }

      // Kiểm tra phân quyền cổng đăng nhập riêng (Khách / Admin-Điều hành / HDV)
      if (expectedPortal === 'admin' && !['ADMIN', 'OPERATOR'].includes(user.role)) {
        return res.status(403).json({
          status: 'error',
          code: 'FORBIDDEN_PORTAL',
          message: 'Tài khoản này không có quyền truy cập Cổng Quản trị / Điều hành.'
        });
      }
      if (expectedPortal === 'guide' && user.role !== 'GUIDE') {
        return res.status(403).json({
          status: 'error',
          code: 'FORBIDDEN_PORTAL',
          message: 'Tài khoản này không phải tài khoản Hướng dẫn viên.'
        });
      }
      if (expectedPortal === 'customer' && user.role !== 'CUSTOMER') {
        return res.status(403).json({
          status: 'error',
          code: 'FORBIDDEN_PORTAL',
          message: `Tài khoản thuộc vai trò ${user.role}. Vui lòng đăng nhập tại cổng ${user.role === 'GUIDE' ? 'Hướng dẫn viên (/guide)' : 'Điều hành (/admin)'}.`
        });
      }

      const token = createToken(user);
      AuditLogService.record({
        actor: user,
        action: 'USER_LOGIN',
        targetType: 'AUTH',
        targetId: user.id,
        summary: `Đăng nhập thành công vai trò ${user.role}`,
        ipAddress: req.socket?.remoteAddress
      });
      return res.json({
        status: 'success',
        data: {
          token,
          user: UserModel.toSafeUser(user)
        }
      });
    }

    if (pathname === '/api/auth/register' && method === 'POST') {
      const { fullName, email, phone, password } = req.body;
      if (!fullName || !email || !phone || !password || password.length < 8) {
        return res.status(400).json({ status: 'error', message: 'Vui lòng nhập đầy đủ thông tin và mật khẩu tối thiểu 8 ký tự.' });
      }
      if (await UserModel.findByEmailAsync(email)) {
        return res.status(409).json({ status: 'error', message: 'Email này đã được đăng ký.' });
      }
      const newUser = await UserModel.createAsync({ fullName, email, phone, password, role: 'CUSTOMER' });
      const token = createToken(newUser);
      return res.status(201).json({
        status: 'success',
        data: {
          token,
          user: UserModel.toSafeUser(newUser)
        }
      });
    }

    if (pathname === '/api/auth/me' && method === 'GET') {
      if (req.user?.id) {
        const fresh = await UserModel.findByIdAsync(req.user.id);
        if (fresh) {
          return res.json({ status: 'success', data: { user: UserModel.toSafeUser(fresh) } });
        }
      }
      return res.json({ status: 'success', data: { user: req.user } });
    }

    if (pathname === '/api/auth/profile' && method === 'PATCH') {
      if (!requireAuth(req, res)) return;
      const { fullName, phone, address, dateOfBirth, gender, avatarUrl } = req.body || {};
      if (avatarUrl && String(avatarUrl).length > 750000) {
        return res.status(400).json({ status: 'error', message: 'Ảnh đại diện quá lớn, vui lòng chọn ảnh nhỏ hơn.' });
      }
      const updated = await UserModel.updateProfileAsync(req.user.id, {
        fullName, phone, address, dateOfBirth, gender, avatarUrl
      });
      if (!updated) {
        return res.status(404).json({ status: 'error', message: 'Không tìm thấy tài khoản.' });
      }
      return res.json({
        status: 'success',
        message: 'Đã cập nhật hồ sơ cá nhân!',
        data: { user: updated }
      });
    }

    // 1b. Admin-only Account & Role Management (Chỉ ADMIN, chặn OPERATOR/GUIDE/CUSTOMER)
    if (pathname === '/api/users' && method === 'GET') {
      if (!checkRole(req, res, ['ADMIN'])) return;
      const users = await UserModel.findAllSafeAsync();
      return res.json({ status: 'success', data: users });
    }
    if (pathname === '/api/users' && method === 'POST') {
      if (!checkRole(req, res, ['ADMIN'])) return;
      const { fullName, email, phone, password, role, routes, address, dateOfBirth, gender, avatarUrl } = req.body;
      if (!fullName || !email || !password || !role) {
        return res.status(400).json({ status: 'error', message: 'Thiếu thông tin tạo tài khoản.' });
      }
      if (await UserModel.findByEmailAsync(email)) {
        return res.status(409).json({ status: 'error', message: 'Email đã tồn tại.' });
      }
      const created = await UserModel.createAsync({
        fullName, email, phone: phone || '', password, role, routes, address, dateOfBirth, gender, avatarUrl
      });
      return res.status(201).json({ status: 'success', data: UserModel.toSafeUser(created) });
    }
    if (pathname.startsWith('/api/users/') && pathname.endsWith('/role') && method === 'PATCH') {
      if (!checkRole(req, res, ['ADMIN'])) return;
      const userId = pathname.split('/')[3];
      const updated = await UserModel.updateByAdminAsync(userId, { role: req.body.role });
      if (!updated) return res.status(404).json({ status: 'error', message: 'Không tìm thấy tài khoản.' });
      return res.json({ status: 'success', data: updated });
    }
    if (pathname.startsWith('/api/users/') && pathname.split('/').length === 4 && method === 'PATCH') {
      if (!checkRole(req, res, ['ADMIN'])) return;
      const userId = pathname.split('/')[3];
      const { fullName, email, phone, address, dateOfBirth, gender, avatarUrl, role, password } = req.body || {};
      if (avatarUrl && String(avatarUrl).length > 750000) {
        return res.status(400).json({ status: 'error', message: 'Ảnh đại diện quá lớn.' });
      }
      try {
        const updated = await UserModel.updateByAdminAsync(userId, {
          fullName, email, phone, address, dateOfBirth, gender, avatarUrl, role, password
        });
        if (!updated) return res.status(404).json({ status: 'error', message: 'Không tìm thấy tài khoản.' });
        return res.json({ status: 'success', message: 'Đã cập nhật thông tin người dùng!', data: updated });
      } catch (err) {
        if (err.message === 'EMAIL_EXISTS') {
          return res.status(409).json({ status: 'error', message: 'Email này đã được sử dụng bởi tài khoản khác.' });
        }
        throw err;
      }
    }

    // 2. Tours & Departures (Công khai GET, Chỉ OPERATOR/ADMIN POST/PATCH/DELETE)
    if (pathname === '/api/tours' && method === 'GET') {
      return TourController.list(req, res);
    }
    if (pathname.startsWith('/api/tours/') && method === 'GET') {
      req.params.id = pathname.split('/')[3];
      return TourController.detail(req, res);
    }
    if (pathname === '/api/tours' && method === 'POST') {
      if (!checkRole(req, res, ['OPERATOR', 'ADMIN'])) return;
      AuditLogService.record({
        actor: req.user,
        action: 'TOUR_CREATE',
        targetType: 'TOUR',
        targetId: req.body?.name || 'new',
        summary: `Tạo tour mới: ${req.body?.name || ''}`
      });
      return TourController.create(req, res);
    }
    if (pathname.startsWith('/api/tours/') && pathname.split('/').length === 4 && method === 'PATCH') {
      if (!checkRole(req, res, ['OPERATOR', 'ADMIN'])) return;
      req.params.id = pathname.split('/')[3];
      AuditLogService.record({
        actor: req.user,
        action: 'TOUR_UPDATE',
        targetType: 'TOUR',
        targetId: req.params.id,
        summary: `Cập nhật tour ${req.params.id}`
      });
      return TourController.update(req, res);
    }
    if (pathname.startsWith('/api/tours/') && pathname.split('/').length === 4 && method === 'DELETE') {
      if (!checkRole(req, res, ['OPERATOR', 'ADMIN'])) return;
      req.params.id = pathname.split('/')[3];
      AuditLogService.record({
        actor: req.user,
        action: 'TOUR_ARCHIVE_ATTEMPT',
        targetType: 'TOUR',
        targetId: req.params.id,
        summary: `Yêu cầu lưu trữ/xóa tour ${req.params.id}`
      });
      return TourController.remove(req, res);
    }
    if (pathname === '/api/departures' && method === 'POST') {
      if (!checkRole(req, res, ['OPERATOR', 'ADMIN'])) return;
      AuditLogService.record({
        actor: req.user,
        action: 'DEPARTURE_CREATE',
        targetType: 'DEPARTURE',
        targetId: req.body?.tourId || 'new',
        summary: `Thêm lịch khởi hành cho tour ${req.body?.tourId || ''}`
      });
      return TourController.createDeparture(req, res);
    }
    if (pathname.startsWith('/api/departures/') && pathname.split('/').length === 4 && method === 'PATCH') {
      if (!checkRole(req, res, ['OPERATOR', 'ADMIN'])) return;
      req.params.id = pathname.split('/')[3];
      AuditLogService.record({
        actor: req.user,
        action: 'DEPARTURE_UPDATE',
        targetType: 'DEPARTURE',
        targetId: req.params.id,
        summary: `Cập nhật lịch khởi hành ${req.params.id}`
      });
      return TourController.updateDeparture(req, res);
    }
    if (pathname.startsWith('/api/departures/') && pathname.endsWith('/seats') && method === 'GET') {
      req.params.id = pathname.split('/')[3];
      return BookingController.seatMap(req, res);
    }
    if (pathname === '/api/trips/best' && method === 'GET') {
      return ChatbotController.bestTrips(req, res);
    }

    // 3. Bookings (Yêu cầu đăng nhập: CUSTOMER xem/đặt/huỷ đơn của mình, OPERATOR/ADMIN quản lý tất cả)
    if (pathname === '/api/bookings/hold' && method === 'POST') {
      if (!requireAuth(req, res)) return;
      if (!checkRole(req, res, ['CUSTOMER', 'OPERATOR', 'ADMIN'])) return;
      return BookingController.createHold(req, res);
    }
    if (pathname === '/api/bookings' && method === 'GET') {
      if (!requireAuth(req, res)) return;
      if (!checkRole(req, res, ['CUSTOMER', 'OPERATOR', 'ADMIN'])) return;
      return BookingController.list(req, res);
    }
    if (pathname.startsWith('/api/bookings/') && pathname.endsWith('/cancel') && method === 'POST') {
      if (!requireAuth(req, res)) return;
      if (!checkRole(req, res, ['CUSTOMER', 'OPERATOR', 'ADMIN'])) return;
      req.params.id = pathname.split('/')[3];
      return BookingController.cancel(req, res);
    }
    if (pathname.startsWith('/api/bookings/') && method === 'GET') {
      if (!requireAuth(req, res)) return;
      req.params.id = pathname.split('/')[3];
      return BookingController.detail(req, res);
    }
    if (pathname === '/api/notifications' && method === 'GET') {
      if (!requireAuth(req, res)) return;
      return BookingController.notifications(req, res);
    }
    if (pathname === '/api/notifications/read' && method === 'POST') {
      if (!requireAuth(req, res)) return;
      return BookingController.markNotificationsRead(req, res);
    }

    // 4. Payments
    if (pathname === '/api/payments/checkout' && method === 'POST') {
      if (!requireAuth(req, res)) return;
      return PaymentController.createCheckout(req, res);
    }
    if (pathname === '/api/payments/webhook' && method === 'POST') {
      return PaymentController.webhook(req, res);
    }

    // 5. Guides & Check-in
    if (pathname === '/api/guides' && method === 'GET') {
      if (!checkRole(req, res, ['OPERATOR', 'ADMIN'])) return;
      return GuideController.list(req, res);
    }
    if (pathname === '/api/guides/assign' && method === 'POST') {
      if (!checkRole(req, res, ['OPERATOR', 'ADMIN'])) return;
      return GuideController.assign(req, res);
    }
    if (pathname === '/api/guides/schedule' && method === 'GET') {
      if (!checkRole(req, res, ['GUIDE', 'OPERATOR', 'ADMIN'])) return;
      return GuideController.schedule(req, res);
    }
    if (pathname === '/api/guides/checkin' && method === 'POST') {
      if (!checkRole(req, res, ['GUIDE', 'OPERATOR', 'ADMIN'])) return;
      return GuideController.checkIn(req, res);
    }

    // 6. Custom Tours (Khách đã đăng nhập gửi yêu cầu, OPERATOR/ADMIN xem danh sách & báo giá)
    if (pathname === '/api/custom-tours' && method === 'GET') {
      if (!checkRole(req, res, ['OPERATOR', 'ADMIN'])) return;
      return CustomTourController.list(req, res);
    }
    if (pathname === '/api/custom-tours' && method === 'POST') {
      if (!requireAuth(req, res)) return;
      if (!checkRole(req, res, ['CUSTOMER', 'OPERATOR', 'ADMIN'])) return;
      return CustomTourController.create(req, res);
    }
    if (pathname.startsWith('/api/custom-tours/') && pathname.endsWith('/quote') && method === 'PATCH') {
      if (!checkRole(req, res, ['OPERATOR', 'ADMIN'])) return;
      req.params.id = pathname.split('/')[3];
      return CustomTourController.updateQuote(req, res);
    }

    // 7. Blog Posts
    if (pathname === '/api/blogs' && method === 'GET') {
      return BlogController.list(req, res);
    }
    if (pathname === '/api/blogs' && method === 'POST') {
      if (!checkRole(req, res, ['OPERATOR', 'ADMIN'])) return;
      return BlogController.create(req, res);
    }
    if (pathname.startsWith('/api/blogs/') && pathname.endsWith('/status') && method === 'PATCH') {
      if (!checkRole(req, res, ['OPERATOR', 'ADMIN'])) return;
      req.params.id = pathname.split('/')[3];
      return BlogController.updateStatus(req, res);
    }
    if (pathname.startsWith('/api/blogs/') && method === 'GET') {
      req.params.id = pathname.split('/')[3];
      return BlogController.detail(req, res);
    }

    // 8. Reports & Dashboard
    if (pathname === '/api/reports/dashboard' && method === 'GET') {
      if (!checkRole(req, res, ['OPERATOR', 'ADMIN'])) return;
      return ReportController.dashboard(req, res);
    }

    // 9. Chatbot Mây AI & Quản trị Kho tri thức RAG (TOUR-5 & TOUR-9 - Cường)
    if (pathname === '/api/chatbot/message' && method === 'POST') {
      if (!chatbotRateLimiter(req, res)) return;
      return ChatbotController.message(req, res);
    }
    if (pathname === '/api/chatbot/config' && method === 'GET') {
      if (!checkRole(req, res, ['OPERATOR', 'ADMIN'])) return;
      return ChatbotController.getConfig(req, res);
    }
    if (pathname === '/api/chatbot/config' && method === 'PATCH') {
      if (!checkRole(req, res, ['OPERATOR', 'ADMIN'])) return;
      return ChatbotController.updateConfig(req, res);
    }
    if (pathname === '/api/chatbot/knowledge' && method === 'GET') {
      if (!checkRole(req, res, ['OPERATOR', 'ADMIN'])) return;
      return ChatbotController.getKnowledge(req, res);
    }
    if (pathname === '/api/chatbot/knowledge' && method === 'POST') {
      if (!checkRole(req, res, ['OPERATOR', 'ADMIN'])) return;
      return ChatbotController.manageKnowledge(req, res);
    }
    if (pathname.startsWith('/api/chatbot/knowledge/') && pathname.split('/').length === 5 && method === 'DELETE') {
      if (!checkRole(req, res, ['OPERATOR', 'ADMIN'])) return;
      req.params.id = pathname.split('/')[4];
      return ChatbotController.deleteFaq(req, res);
    }
    if (pathname === '/api/chatbot/logs' && method === 'GET') {
      if (!checkRole(req, res, ['OPERATOR', 'ADMIN'])) return;
      return ChatbotController.getLogs(req, res);
    }
    if (pathname === '/api/chatbot/history' && method === 'GET') {
      return ChatbotController.getHistory(req, res);
    }
    if (pathname === '/api/chatbot/api-key' && method === 'POST') {
      if (!checkRole(req, res, ['ADMIN'])) return;
      return ChatbotController.configureApiKey(req, res);
    }

    // Static Web Portals (3 cổng riêng biệt: Khách hàng /, Admin /admin, Hướng dẫn viên /guide)
    const publicDir = path.join(__dirname, '../public');
    if (pathname === '/' || pathname === '/index.html') {
      return serveStaticFile(res, path.join(publicDir, 'index.html'), 'text/html; charset=utf-8');
    }
    if (pathname === '/admin' || pathname === '/admin.html') {
      return serveStaticFile(res, path.join(publicDir, 'admin.html'), 'text/html; charset=utf-8');
    }
    if (pathname === '/guide' || pathname === '/guide.html') {
      return serveStaticFile(res, path.join(publicDir, 'guide.html'), 'text/html; charset=utf-8');
    }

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

    return res.status(404).json({ status: 'error', message: 'API Endpoint không tồn tại.' });
  } catch (err) {
    console.error('Server error:', err);
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

const PORT = env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`================================================================`);
  console.log(` MÂY TRAVEL - HỆ THỐNG BÁN TOUR & MÂY AI ĐANG CHẠY!`);
  console.log(` - Cổng Khách hàng:       http://localhost:${PORT}/`);
  console.log(` - Cổng Quản trị / ĐH:    http://localhost:${PORT}/admin`);
  console.log(` - Cổng Hướng dẫn viên:   http://localhost:${PORT}/guide`);
  console.log(` - Tài liệu OpenAPI 3.0:  http://localhost:${PORT}/api/docs`);
  console.log(`================================================================`);
});

module.exports = server;

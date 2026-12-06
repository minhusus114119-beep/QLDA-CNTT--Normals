/**
 * Kiểm thử Tích hợp E2E toàn bộ luồng MVC & API của Mây Travel + Mây AI
 * Bao phủ đầy đủ AC-01 đến AC-12:
 * Static Views, Auth & RBAC (AC-12), Tours & Filter (AC-01), Zero Overbooking Đồng Thời (AC-03),
 * Hold & Webhook Idempotent + Thanh toán 100% + Email (AC-04, AC-05),
 * Guide Schedule, Check-in & Conflict HTTP 409 (AC-07), Custom Tour, Blog, Report Dashboard (AC-08), Mây AI
 */

const { spawn } = require('child_process');
const http = require('http');
const assert = require('assert');
const path = require('path');

const TEST_PORT = 3099;
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;

function request(method, urlPath, body = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      `${BASE_URL}${urlPath}`,
      {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...headers
        }
      },
      res => {
        let data = '';
        res.on('data', chunk => { data += chunk; });
        res.on('end', () => {
          let parsed = data;
          try { parsed = JSON.parse(data); } catch {}
          resolve({ status: res.statusCode, body: parsed, raw: data });
        });
      }
    );
    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

async function waitForServer(retries = 25) {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await request('GET', '/api/tours');
      if (res.status === 200) return;
    } catch {}
    await new Promise(r => setTimeout(r, 200));
  }
  throw new Error('Server không khởi động kịp thời');
}

async function runE2E() {
  const serverProc = spawn(process.execPath, [path.join(__dirname, '../../src/server.js')], {
    env: { ...process.env, PORT: String(TEST_PORT), SKIP_SUPABASE_SYNC: '1' },
    stdio: 'pipe'
  });

  let passed = 0;
  function check(cond, label) {
    assert(cond, label);
    passed++;
    console.log(`  [PASS] ${label}`);
  }

  try {
    await waitForServer();
    console.log('===============================================================');
    console.log(' KIỂM THỬ TÍCH HỢP E2E - MÂY TRAVEL & MÂY AI (AC-01 -> AC-12)');
    console.log('===============================================================\n');

    // 1. Static Views (3 cổng riêng biệt: Khách hàng /, Admin /admin, HDV /guide)
    const home = await request('GET', '/');
    check(
      home.status === 200 &&
      home.raw.includes('Mây AI') &&
      !home.raw.includes('Đăng nhập Admin / ĐH') &&
      !home.raw.includes('Đăng nhập HDV'),
      'Trang chủ Khách hàng (/) hiển thị thuần khách hàng, không hiện nút đăng nhập Admin/HDV'
    );
    const adminPage = await request('GET', '/admin');
    check(adminPage.status === 200 && adminPage.raw.includes('admin-login-screen') && adminPage.raw.includes('KHÔNG GIAN ĐIỀU HÀNH'), 'Trang đăng nhập Admin/Điều hành (/admin) tách biệt hoàn toàn');
    const guidePage = await request('GET', '/guide');
    check(guidePage.status === 200 && guidePage.raw.includes('guide-login-screen') && guidePage.raw.includes('DÀNH CHO HƯỚNG DẪN VIÊN'), 'Trang đăng nhập Hướng dẫn viên (/guide) tách biệt hoàn toàn');
    const css = await request('GET', '/styles.css');
    check(css.status === 200 && css.raw.includes('--may-blue'), 'Tệp styles.css tải thành công');
    const js = await request('GET', '/app.js');
    check(js.status === 200 && js.raw.includes('switchAppMode'), 'Tệp app.js tải thành công');

    // 2. Auth Login theo từng cổng riêng & Chặn chéo cổng (expectedPortal)
    const custLogin = await request('POST', '/api/auth/login', { email: 'minhanh@email.com', password: 'customer123', expectedPortal: 'customer' });
    check(custLogin.status === 200 && custLogin.body.data.user.role === 'CUSTOMER', 'Auth: Đăng nhập CUSTOMER tại cổng Khách hàng thành công');
    const custHeaders = { Authorization: `Bearer ${custLogin.body.data.token}` };

    const custToAdmin = await request('POST', '/api/auth/login', { email: 'minhanh@email.com', password: 'customer123', expectedPortal: 'admin' });
    check(custToAdmin.status === 403 && custToAdmin.body.code === 'FORBIDDEN_PORTAL', 'RBAC Portal: Chặn CUSTOMER đăng nhập vào cổng Admin (/admin)');

    const custToGuide = await request('POST', '/api/auth/login', { email: 'minhanh@email.com', password: 'customer123', expectedPortal: 'guide' });
    check(custToGuide.status === 403 && custToGuide.body.code === 'FORBIDDEN_PORTAL', 'RBAC Portal: Chặn CUSTOMER đăng nhập vào cổng HDV (/guide)');

    const opLogin = await request('POST', '/api/auth/login', { email: 'dieuhanh@maytravel.vn', password: 'operator123', expectedPortal: 'admin' });
    check(opLogin.status === 200 && opLogin.body.data.user.role === 'OPERATOR', 'Auth: Đăng nhập OPERATOR tại cổng Admin thành công');
    const opHeaders = { Authorization: `Bearer ${opLogin.body.data.token}` };

    const adminLogin = await request('POST', '/api/auth/login', { email: 'admin@maytravel.vn', password: 'admin123', expectedPortal: 'admin' });
    check(adminLogin.status === 200 && adminLogin.body.data.user.role === 'ADMIN', 'Auth: Đăng nhập ADMIN tại cổng Admin thành công');
    const adminHeaders = { Authorization: `Bearer ${adminLogin.body.data.token}` };

    const guideLogin = await request('POST', '/api/auth/login', { email: 'hainam@maytravel.vn', password: 'guide123', expectedPortal: 'guide' });
    check(guideLogin.status === 200 && guideLogin.body.data.user.role === 'GUIDE', 'Auth: Đăng nhập GUIDE tại cổng HDV thành công');
    const guideHeaders = { Authorization: `Bearer ${guideLogin.body.data.token}` };

    // 3. AC-12: RBAC Access Control Enforcement (bao gồm phân tách ADMIN vs OPERATOR vs CUSTOMER vs GUEST)
    const guestBook = await request('POST', '/api/bookings/hold', { departure_id: 'dep-pq-2512', adults_count: 1, contact: { full_name: 'Guest', phone: '090' } });
    check(guestBook.status === 401 && guestBook.body.code === 'UNAUTHORIZED', 'AC-12: Khách chưa đăng nhập (GUEST) bị yêu cầu đăng nhập (401) khi đặt tour');

    const guestDash = await request('GET', '/api/reports/dashboard');
    check(guestDash.status === 403 && guestDash.body.code === 'FORBIDDEN', 'AC-12: Khách vãng lai bị chặn (403) khi gọi Dashboard điều hành');

    const custCreateTour = await request('POST', '/api/tours', { name: 'Hack Tour', destination: 'Test', basePrice: 1000000 }, custHeaders);
    check(custCreateTour.status === 403 && custCreateTour.body.code === 'FORBIDDEN', 'AC-12: Khách hàng CUSTOMER bị chặn (403) khi tạo Tour');

    const custAssignGuide = await request('POST', '/api/guides/assign', { guide_id: 'guide-01', departure_id: 'dep-ha-1912' }, custHeaders);
    check(custAssignGuide.status === 403, 'AC-12: Khách hàng CUSTOMER bị chặn (403) khi phân công HDV');

    const opUsers = await request('GET', '/api/users', null, opHeaders);
    check(opUsers.status === 403 && opUsers.body.code === 'FORBIDDEN', 'AC-12: OPERATOR bị chặn (403) khi truy cập Quản lý tài khoản của ADMIN');

    const adminUsers = await request('GET', '/api/users', null, adminHeaders);
    check(adminUsers.status === 200 && adminUsers.body.data.length >= 6, 'AC-12: Chỉ ADMIN được phép xem danh sách & phân quyền tài khoản');

    // 4. Tours & Multi-Filter (AC-01)
    const toursRes = await request('GET', '/api/tours?destination=%C4%90%C3%A0%20L%E1%BA%A1t&budget_max=4000000&only_available=true');
    check(toursRes.status === 200 && toursRes.body.data.items.length >= 2, 'AC-01: Lọc tour Đà Lạt <= 4tr còn chỗ trả về >= 2 tour');

    // 5. Mây AI Multi-turn Conversation Flow & Booking Lookup
    const sid = 'e2e-session-' + Date.now();
    const turn1 = await request('POST', '/api/chatbot/message', {
      session_id: sid,
      message: 'Mình muốn đi Đà Lạt 3 ngày 2 đêm vào tháng 12, khoảng 4 triệu/người.'
    });
    check(turn1.status === 200 && turn1.body.data.trip_plan?.destination === 'Đà Lạt' && turn1.body.data.quick_replies.length > 0, 'Mây AI lượt 1: Ghi nhận trip_plan và hỏi số lượng khách kèm quick replies');

    const turn2 = await request('POST', '/api/chatbot/message', {
      session_id: sid,
      message: '4 người lớn, không có trẻ em.'
    });
    check(turn2.status === 200 && turn2.body.data.suggested_tours.length >= 1, 'Mây AI lượt 2: Gợi ý đúng tour thật phù hợp ngân sách & số khách');

    const lowBudget = await request('POST', '/api/chatbot/message', {
      session_id: 'e2e-low-' + Date.now(),
      message: 'Đà Lạt 3N2Đ, 4 người lớn, đi ngày 18/12, dưới 1 triệu/người nhé.'
    });
    check(lowBudget.status === 200 && lowBudget.body.data.no_match === true, 'Mây AI ngân sách quá thấp: Trả trạng thái Chưa có tour phù hợp (no_match)');

    const lookupBot = await request('POST', '/api/chatbot/message', {
      session_id: 'e2e-lookup-' + Date.now(),
      message: 'Tôi đã thanh toán cọc đơn MY261201 chưa?'
    });
    check(lookupBot.status === 200 && lookupBot.body.data.reply.includes('MY261201'), 'Mây AI tra cứu đơn MY261201 trực tiếp từ CSDL');

    // 6. AC-03: Zero Overbooking với 2 HTTP Requests ĐỒNG THỜI (Promise.all)
    // dep-pq-1812 hiện có maxSeats=16, đã đặt 8 (2+4+2) -> còn đúng 8 chỗ
    const [conc1, conc2] = await Promise.all([
      request('POST', '/api/bookings/hold', {
        departure_id: 'dep-pq-1812',
        adults_count: 5,
        children_count: 0,
        contact: { full_name: 'Concurrent A', phone: '0901111111', email: 'a@test.vn' }
      }, custHeaders),
      request('POST', '/api/bookings/hold', {
        departure_id: 'dep-pq-1812',
        adults_count: 5,
        children_count: 0,
        contact: { full_name: 'Concurrent B', phone: '0902222222', email: 'b@test.vn' }
      }, custHeaders)
    ]);
    const concStatuses = [conc1.status, conc2.status].sort();
    check(concStatuses[0] === 201 && concStatuses[1] === 409, 'AC-03: 2 request đồng thời xin 5 chỗ trên chuyến còn 8 chỗ -> Chỉ 1 thành công (201), 1 bị từ chối (409 INSUFFICIENT_SEATS)');

    // 7. Booking Hold 15m + Webhook Deposit + Remaining 70% -> PAID_FULL (AC-04, AC-05)
    const holdRes = await request('POST', '/api/bookings/hold', {
      departure_id: 'dep-pq-2512',
      adults_count: 2,
      children_count: 0,
      contact: { full_name: 'E2E Tester', phone: '0909998888', email: 'e2e@maytravel.vn' }
    }, custHeaders);
    check(holdRes.status === 201 && holdRes.body.data.status === 'PENDING_HOLD', 'AC-04: Tạo giữ chỗ 15 phút thành công');

    const bkCode = holdRes.body.data.booking_code;
    const depositAmt = holdRes.body.data.pricing.deposit_required;
    const remainingAmt = holdRes.body.data.pricing.remaining_amount;
    const txnId = 'TXN-E2E-' + Date.now();

    const pay1 = await request('POST', '/api/payments/webhook', {
      orderId: bkCode, transactionId: txnId, amount: depositAmt, paymentType: 'DEPOSIT', status: 'PAID'
    }, { 'x-signature': 'demo_signature' });
    check(pay1.status === 200 && pay1.body.data.updatedBookingStatus === 'DEPOSITED', 'AC-05: Webhook thanh toán cọc thành công -> DEPOSITED');

    const payDup = await request('POST', '/api/payments/webhook', {
      orderId: bkCode, transactionId: txnId, amount: depositAmt, paymentType: 'DEPOSIT', status: 'PAID'
    }, { 'x-signature': 'demo_signature' });
    check(payDup.status === 200 && payDup.body.data.isIdempotentDuplicate === true, 'AC-05: Webhook trùng transactionId được xử lý Idempotent');

    const payRem = await request('POST', '/api/payments/webhook', {
      orderId: bkCode, transactionId: 'TXN-REM-' + Date.now(), amount: remainingAmt, paymentType: 'REMAINING', status: 'PAID'
    }, { 'x-signature': 'demo_signature' });
    check(payRem.status === 200 && payRem.body.data.updatedBookingStatus === 'PAID_FULL', 'AC-05: Thanh toán phần còn lại 70% chuyển sang PAID_FULL');

    // 8. Custom Tour Request & Operator Quote (M8)
    const ctCreate = await request('POST', '/api/custom-tours', {
      destination: 'Côn Đảo nghỉ dưỡng',
      estimatedDate: '25/12/2026',
      guestsCount: '6 người lớn',
      budget: '5 – 7 triệu',
      contactPhone: '0901239999'
    }, custHeaders);
    check(ctCreate.status === 201 && ctCreate.body.data.status === 'Mới nhận', 'M8: Khách gửi yêu cầu tour thiết kế riêng thành công');

    const ctQuote = await request('PATCH', `/api/custom-tours/${ctCreate.body.data.id}/quote`, {
      quotedPrice: 5400000,
      status: 'Đã gửi báo giá'
    }, opHeaders);
    check(ctQuote.status === 200 && ctQuote.body.data.quotedPrice === 5400000, 'M8: Điều hành báo giá tour thiết kế riêng thành công');

    // 9. Blog API (M8)
    const blogs = await request('GET', '/api/blogs?status=Xu%E1%BA%A5t%20b%E1%BA%A3n');
    check(blogs.status === 200 && blogs.body.data.length >= 3, 'M8: Lấy danh sách Blog Cẩm nang du lịch thành công');

    // 10. AC-07: Guide Schedule Conflict Detection & Check-in (Page 30-31)
    // guide-01 đang dẫn dep-pq-1812 (18-20/12/2026). Gán tiếp dep-dl-1812 (18-20/12/2026) -> 409 CONFLICT
    const conflictAssign = await request('POST', '/api/guides/assign', {
      guide_id: 'guide-01',
      departure_id: 'dep-dl-1812'
    }, opHeaders);
    check(conflictAssign.status === 409 && conflictAssign.body.code === 'GUIDE_SCHEDULE_CONFLICT', 'AC-07: Phân công HDV trùng ngày bị chặn với mã 409 GUIDE_SCHEDULE_CONFLICT');

    const gSched = await request('GET', '/api/guides/schedule?guide_id=guide-01', null, guideHeaders);
    check(gSched.status === 200 && gSched.body.data.length >= 1, 'HDV: Lấy lịch được phân công và danh sách khách thành công');

    const firstPax = gSched.body.data[0].passengers[0];
    if (firstPax) {
      const checkInRes = await request('POST', '/api/guides/checkin', {
        booking_id: firstPax.bookingId,
        checked_in: true
      }, guideHeaders);
      check(checkInRes.status === 200 && checkInRes.body.data.checkedIn === true, 'HDV: Điểm danh khách tại điểm đón thành công');
    }

    // 11. Operator Dashboard & Reports (AC-08)
    const dash = await request('GET', '/api/reports/dashboard', null, opHeaders);
    check(dash.status === 200 && dash.body.data.metrics.total_revenue > 0 && dash.body.data.revenue_by_destination.length > 0, 'AC-08: Dashboard báo cáo doanh thu, lấp đầy & điểm đến chính xác');

    // 12. AC-13: Trang Đơn của tôi, Chi tiết đơn & Vé điện tử, Bảo vệ quyền sở hữu
    const myBookings = await request('GET', '/api/bookings', null, custHeaders);
    const sampleOrder = (myBookings.body.data || []).find(b => b.bookingCode === 'MY261201');
    check(
      myBookings.status === 200 &&
      sampleOrder &&
      sampleOrder.guide &&
      sampleOrder.guide.fullName === 'Trần Hải Nam' &&
      Array.isArray(sampleOrder.payments) &&
      sampleOrder.refundPreview !== undefined,
      'AC-13: GET /api/bookings trả về đơn của khách kèm guide, payments và refundPreview'
    );

    const ownDetail = await request('GET', '/api/bookings/MY261201', null, custHeaders);
    check(
      ownDetail.status === 200 &&
      ownDetail.body.data.guide?.fullName === 'Trần Hải Nam' &&
      ownDetail.body.data.payments?.length >= 1 &&
      ownDetail.body.data.refundPreview !== undefined,
      'AC-13: GET /api/bookings/:id trả về chi tiết đơn & HDV cho chủ sở hữu'
    );

    const otherDetail = await request('GET', '/api/bookings/MY261202', null, custHeaders);
    check(otherDetail.status === 403 && otherDetail.body.code === 'FORBIDDEN', 'AC-13: Chặn CUSTOMER xem chi tiết đơn của khách khác (403)');

    // Tạo hold mới rồi hủy ngay -> refundAmount phải bằng 0 vì chưa thanh toán cọc
    const holdForCancel = await request('POST', '/api/bookings/hold', {
      departure_id: 'dep-nb-2212',
      adults_count: 1,
      children_count: 0,
      contact: { full_name: 'Nguyễn Minh Anh', phone: '090 123 4567', email: 'minhanh@email.com' }
    }, custHeaders);
    check(holdForCancel.status === 201, 'AC-13: Tạo đơn PENDING_HOLD để kiểm thử hủy đơn chưa cọc');
    const cancelPending = await request('POST', `/api/bookings/${holdForCancel.body.data.booking_id}/cancel`, { reason: 'CUSTOMER_CANCEL' }, custHeaders);
    check(
      cancelPending.status === 200 &&
      cancelPending.body.data.booking_status === 'CANCELLED' &&
      cancelPending.body.data.refund.refundAmount === 0,
      'AC-13: Hủy đơn PENDING_HOLD hoàn 0đ vì chưa thanh toán cọc'
    );
    const cancelAgain = await request('POST', `/api/bookings/${holdForCancel.body.data.booking_id}/cancel`, { reason: 'CUSTOMER_CANCEL' }, custHeaders);
    check(cancelAgain.status === 400, 'AC-13: Không cho phép hủy lặp lại đơn đã CANCELLED (400)');

    check(
      js.raw.includes('openOrderDetail') && js.raw.includes("s === 'order_detail'") && !js.raw.includes("alert('Mã đặt chỗ:"),
      'AC-13: Giao diện app.js có màn hình Chi tiết đơn & Vé điện tử (không dùng alert stub)'
    );

    // 13. AC-14: Vé tour xe, cấp số ghế không trùng, thông báo đặt vé, bản đồ tuyến TP.HCM -> Nha Trang & Trạm Bò Long Thành
    const ntTourRes = await request('GET', '/api/tours/tour-nhatrang-bienxanh');
    const longThanhStop = ntTourRes.body.data?.routeMap?.stops?.find(st => st.name.includes('Long Thành'));
    check(
      ntTourRes.status === 200 &&
      ntTourRes.body.data?.routeMap?.polyline?.length >= 3 &&
      longThanhStop &&
      Boolean(longThanhStop.history) &&
      Array.isArray(longThanhStop.specialties) && longThanhStop.specialties.length > 0 &&
      Array.isArray(longThanhStop.bestSellers) && longThanhStop.bestSellers.length > 0,
      'AC-14: Tour TP.HCM – Nha Trang có bản đồ tuyến đường và Trạm Bò Long Thành đầy đủ lịch sử, đặc sản, mặt hàng bán chạy'
    );

    const ntHold = await request('POST', '/api/bookings/hold', {
      departure_id: 'dep-nt-2012',
      adults_count: 2,
      children_count: 0,
      contact: { full_name: 'Nguyễn Minh Anh', phone: '090 123 4567', email: 'minhanh@email.com' }
    }, custHeaders);
    check(ntHold.status === 201, 'AC-14: Đặt giữ chỗ tuyến TP.HCM – Nha Trang thành công');

    const ntPay = await request('POST', '/api/payments/webhook', {
      orderId: ntHold.body.data.booking_code,
      transactionId: 'TXN-NT-' + Date.now(),
      amount: ntHold.body.data.pricing.deposit_required,
      paymentType: 'DEPOSIT',
      status: 'PAID'
    }, { 'x-signature': 'demo_signature' });
    check(ntPay.status === 200 && ntPay.body.data.updatedBookingStatus === 'DEPOSITED', 'AC-14: Thanh toán vé tour xe Nha Trang thành công');

    const afterNtBookings = await request('GET', '/api/bookings', null, custHeaders);
    const bookedNt = (afterNtBookings.body.data || []).find(b => b.bookingCode === ntHold.body.data.booking_code);
    const seedNt = (afterNtBookings.body.data || []).find(b => b.bookingCode === 'MY261209');
    const hasSeatOverlap = (bookedNt?.seatNumbers || []).some(s => (seedNt?.seatNumbers || []).includes(s));
    const ntNotif = (afterNtBookings.body.notifications || []).find(n => n.bookingCode === ntHold.body.data.booking_code && !n.read);
    check(
      bookedNt &&
      Array.isArray(bookedNt.seatNumbers) && bookedNt.seatNumbers.length === 2 && !hasSeatOverlap &&
      bookedNt.departure?.vehicleName &&
      bookedNt.departure?.vehicleCode &&
      bookedNt.departure?.stationName &&
      bookedNt.departure?.departureTime &&
      bookedNt.departure?.estimatedArrivalTime &&
      Boolean(ntNotif),
      'AC-14: Vé có đủ chuyến xe, mã hiệu, bến xe, giờ đi-đến, ghế không trùng và tạo thông báo chưa đọc tại Đơn của tôi'
    );

    const markRead = await request('POST', '/api/notifications/read', { booking_code: ntHold.body.data.booking_code }, custHeaders);
    const afterRead = await request('GET', '/api/bookings', null, custHeaders);
    const readNotif = (afterRead.body.notifications || []).find(n => n.bookingCode === ntHold.body.data.booking_code);
    check(markRead.status === 200 && readNotif?.read === true, 'AC-14: Đánh dấu thông báo đặt vé đã đọc thành công');

    const getNotifRes = await request('GET', '/api/notifications', null, custHeaders);
    check(
      getNotifRes.status === 200 && Array.isArray(getNotifRes.body.data) && getNotifRes.body.data.some(n => n.bookingCode === ntHold.body.data.booking_code),
      'AC-14: GET /api/notifications trả về danh sách thông báo đã lưu của khách'
    );

    const adminNotifRes = await request('GET', '/api/notifications', null, opHeaders);
    check(
      adminNotifRes.status === 200 && Array.isArray(adminNotifRes.body.data) && adminNotifRes.body.data.some(n => n.bookingCode === ntHold.body.data.booking_code),
      'AC-14: Điều hành/Admin xem được toàn bộ thông báo đặt vé của khách hàng'
    );

    const cancelNotifCheck = await request('GET', '/api/notifications', null, custHeaders);
    check(
      (cancelNotifCheck.body.data || []).some(n => n.bookingId === holdForCancel.body.data.booking_id && n.type === 'BOOKING_CANCELLED'),
      'AC-14: Huỷ đơn tự động lưu thông báo BOOKING_CANCELLED vào danh sách thông báo'
    );

    const adminJs = await request('GET', '/admin.js');
    check(
      js.raw.includes('order-route-map') && js.raw.includes('zoomOrderMap') && js.raw.includes('selectRouteStop') && js.raw.includes('Lịch trình &amp; Bản đồ') && js.raw.includes('showAllNotifications'),
      'AC-14: Giao diện app.js có tab Lịch trình & Bản đồ, nút zoom, chọn trạm dừng chân và mở rộng thông báo đã lưu'
    );
    check(
      adminJs.status === 200 && adminJs.raw.includes('openAdminNotificationsModal') && adminJs.raw.includes('openEditUserModal'),
      'AC-14 & AC-15: Giao diện admin.js có hộp thoại thông báo vé tour và modal chỉnh sửa thông tin người dùng'
    );

    // 14. AC-15: Hồ sơ người dùng (ảnh đại diện, thông tin cá nhân) & Admin chỉnh sửa tài khoản
    const profilePatch = await request('PATCH', '/api/auth/profile', {
      fullName: 'Nguyễn Minh Anh Pro',
      phone: '0905556667',
      address: 'Quận 3, TP.HCM',
      dateOfBirth: '1998-08-15',
      gender: 'Nữ',
      avatarUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200'
    }, custHeaders);
    check(
      profilePatch.status === 200 &&
      profilePatch.body.data.user.fullName === 'Nguyễn Minh Anh Pro' &&
      profilePatch.body.data.user.address === 'Quận 3, TP.HCM' &&
      Boolean(profilePatch.body.data.user.avatarUrl),
      'AC-15: Khách hàng chỉnh sửa ảnh đại diện và thông tin cá nhân qua PATCH /api/auth/profile'
    );

    const custEditAdmin = await request('PATCH', '/api/users/usr-customer-01', { fullName: 'Hack' }, custHeaders);
    check(custEditAdmin.status === 403, 'AC-15: Chặn CUSTOMER chỉnh sửa người dùng khác (403)');

    const adminEditUser = await request('PATCH', '/api/users/usr-customer-01', {
      fullName: 'Nguyễn Minh Anh (Admin Updated)',
      phone: '0988111222',
      address: 'Hà Nội',
      gender: 'Nữ',
      avatarUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=240'
    }, adminHeaders);
    check(
      adminEditUser.status === 200 &&
      adminEditUser.body.data.fullName === 'Nguyễn Minh Anh (Admin Updated)' &&
      adminEditUser.body.data.address === 'Hà Nội',
      'AC-15: ADMIN chỉnh sửa đầy đủ thông tin người dùng qua PATCH /api/users/:id'
    );

    const meRes = await request('GET', '/api/auth/me', null, custHeaders);
    check(
      meRes.status === 200 && meRes.body.data.user.fullName === 'Nguyễn Minh Anh (Admin Updated)' && meRes.body.data.user.address === 'Hà Nội',
      'AC-15: GET /api/auth/me trả về hồ sơ mới nhất đã được Admin cập nhật'
    );

    check(
      !js.raw.includes('Cổng Điều hành / Admin →') &&
      !js.raw.includes('Cổng Hướng dẫn viên →') &&
      js.raw.includes('saveCustomerProfile') &&
      js.raw.includes('handleCustomerAvatarFile'),
      'AC-15: app.js ẩn liên kết cổng quản lý và có form chỉnh sửa thông tin + ảnh đại diện'
    );

    // 15. AC-16: Sơ đồ chọn ghế & Phân loại Xe du lịch / Xe khách
    const sleeperSeatsRes = await request('GET', '/api/departures/dep-nt-2012/seats?vehicle_type=COACH_SLEEPER');
    check(
      sleeperSeatsRes.status === 200 &&
      sleeperSeatsRes.body.data.decks.length === 2 &&
      sleeperSeatsRes.body.data.hasRestStops === true &&
      sleeperSeatsRes.body.data.occupiedSeats.includes('A03'),
      'AC-16: GET /api/departures/:id/seats trả về 2 tầng giường nằm và ghế đỏ đã đặt cho Xe khách'
    );

    const tourBusSeatsRes = await request('GET', '/api/departures/dep-nt-2012/seats?vehicle_type=TOUR_BUS');
    check(
      tourBusSeatsRes.status === 200 &&
      tourBusSeatsRes.body.data.decks.length === 1 &&
      tourBusSeatsRes.body.data.hasRestStops === false,
      'AC-16: GET /api/departures/:id/seats trả về 1 tầng ghế ngồi không ghé trạm cho Xe du lịch'
    );

    const conflictSeatHold = await request('POST', '/api/bookings/hold', {
      departure_id: 'dep-nt-2012',
      adults_count: 2,
      children_count: 0,
      selected_seats: ['A03', 'A05'],
      vehicle_type: 'TOUR_BUS',
      contact: { full_name: 'Nguyễn Minh Anh', phone: '090 123 4567', email: 'minhanh@email.com' }
    }, custHeaders);
    check(
      conflictSeatHold.status === 409 && conflictSeatHold.body.code === 'SEAT_ALREADY_TAKEN',
      'AC-16: Từ chối HTTP 409 SEAT_ALREADY_TAKEN khi đặt ghế đã có người đặt'
    );

    const customSeatHold = await request('POST', '/api/bookings/hold', {
      departure_id: 'dep-nt-2012',
      adults_count: 2,
      children_count: 0,
      selected_seats: ['A09', 'A10'],
      vehicle_type: 'TOUR_BUS',
      contact: { full_name: 'Nguyễn Minh Anh', phone: '090 123 4567', email: 'minhanh@email.com' }
    }, custHeaders);
    check(
      customSeatHold.status === 201 &&
      customSeatHold.body.data.seat_numbers.join(',') === 'A09,A10' &&
      customSeatHold.body.data.vehicle_type === 'TOUR_BUS',
      'AC-16: Đặt giữ chỗ chọn ghế trước (A09, A10) với loại Xe du lịch thành công'
    );

    const notifWithVehicle = await request('GET', '/api/notifications', null, custHeaders);
    const createdNotif = (notifWithVehicle.body.data || []).find(n => n.bookingCode === customSeatHold.body.data.booking_code);
    check(
      Boolean(createdNotif) && createdNotif.message.includes('Xe du lịch') && createdNotif.message.includes('A09, A10'),
      'AC-16: Thông báo lưu đầy đủ thông tin loại xe, chuyến xe và ghế đã chọn'
    );

    check(
      js.raw.includes('toggleBookingSeat') &&
      js.raw.includes('selectBookingVehicleType') &&
      js.raw.includes('TOUR_BUS') &&
      js.raw.includes('COACH_SLEEPER') &&
      js.raw.includes('bg-rose-500'),
      'AC-16: app.js có sơ đồ chọn ghế (ghế đỏ đã đặt), chọn Xe du lịch / Xe khách và hiển thị tuyến thẳng không trạm'
    );

    // 16. AC-17: Bản đồ vị trí khách hàng, tuyến cố định & chặng giao thông 3 màu (Xanh / Vàng / Đỏ)
    const ntAfterTraffic = await request('GET', '/api/tours/tour-nhatrang-bienxanh');
    const segs = ntAfterTraffic.body.data?.routeMap?.trafficSegments || [];
    check(
      ntAfterTraffic.body.data?.routeMap?.isFixedRoute === true &&
      segs.some(s => s.status === 'CLEAR') &&
      segs.some(s => s.status === 'MODERATE') &&
      segs.some(s => s.status === 'JAM'),
      'AC-17: Tour TP.HCM – Nha Trang có tuyến cố định isFixedRoute và đủ 3 trạng thái giao thông CLEAR/MODERATE/JAM'
    );

    check(
      js.raw.includes('requestCustomerMapLocation') &&
      js.raw.includes('trafficSegments') &&
      js.raw.includes('#16A34A') &&
      js.raw.includes('#F59E0B') &&
      js.raw.includes('#EF4444') &&
      js.raw.includes('invalidateSize'),
      'AC-17: app.js hỗ trợ vị trí khách hàng GPS, cố định lộ trình, hiển thị 3 màu giao thông và sửa lỗi tile bản đồ'
    );

    console.log('\n===============================================================');
    console.log(` KẾT QUẢ E2E: ${passed}/${passed} KIỂM THỬ TÍCH HỢP ĐẠT (100%)`);
    console.log('===============================================================');
  } finally {
    serverProc.kill();
    // Khôi phục lại dữ liệu seed sạch sau khi test E2E
    require('../../src/seed/seed').runSeed();
  }
}

runE2E().catch(err => {
  console.error('E2E Test Failed:', err);
  process.exit(1);
});

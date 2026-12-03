/**
 * Controller Cổng Quản Trị & Điều Hành (/admin) - Bảo vệ bằng JWT Token & RBAC (ADMIN / OPERATOR)
 */

const ADMIN_TOKEN_KEY = 'may_admin_token';
const ADMIN_USER_KEY = 'may_admin_user';

const adState = {
  token: localStorage.getItem(ADMIN_TOKEN_KEY),
  user: JSON.parse(localStorage.getItem(ADMIN_USER_KEY) || 'null'),
  tab: 'dashboard',
  search: '',
  dashboard: null,
  tours: [],
  bookings: [],
  guides: [],
  customTours: [],
  blogs: [],
  users: []
};

const fmtVND = (n) => Number(n || 0).toLocaleString('vi-VN') + 'đ';
const fmtDate = (iso) => iso ? new Date(iso).toLocaleDateString('vi-VN') : '';
const fmtRange = (d1, d2) => {
  if (!d1) return '';
  const a = new Date(d1);
  const b = d2 ? new Date(d2) : a;
  return `${String(a.getDate()).padStart(2, '0')} – ${String(b.getDate()).padStart(2, '0')}/${String(b.getMonth() + 1).padStart(2, '0')}/${b.getFullYear()}`;
};

function fillAdminDemo(email, password) {
  document.getElementById('admin-email').value = email;
  document.getElementById('admin-password').value = password;
}

async function submitAdminLogin() {
  const email = document.getElementById('admin-email').value.trim();
  const password = document.getElementById('admin-password').value;
  const errBox = document.getElementById('admin-login-error');
  errBox.classList.add('hidden');

  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, expectedPortal: 'admin' })
  });
  const data = await res.json();

  if (res.ok && data.status === 'success') {
    adState.token = data.data.token;
    adState.user = data.data.user;
    localStorage.setItem(ADMIN_TOKEN_KEY, adState.token);
    localStorage.setItem(ADMIN_USER_KEY, JSON.stringify(adState.user));
    showWorkspace();
  } else {
    errBox.innerText = data.message || 'Đăng nhập thất bại.';
    errBox.classList.remove('hidden');
  }
}

function logoutAdmin() {
  adState.token = null;
  adState.user = null;
  localStorage.removeItem(ADMIN_TOKEN_KEY);
  localStorage.removeItem(ADMIN_USER_KEY);
  document.getElementById('admin-workspace-screen').classList.add('hidden');
  document.getElementById('admin-login-screen').classList.remove('hidden');
}

async function adFetch(url, options = {}) {
  const headers = { ...(options.headers || {}), Authorization: `Bearer ${adState.token}` };
  const res = await fetch(url, { ...options, headers });
  if (res.status === 401 || res.status === 403) {
    const err = await res.clone().json().catch(() => ({}));
    if (res.status === 401) logoutAdmin();
    else alert(err.message || 'Bạn không có quyền thực hiện thao tác này.');
  }
  return res;
}

function showWorkspace() {
  if (!adState.token || !adState.user || !['ADMIN', 'OPERATOR'].includes(adState.user.role)) {
    logoutAdmin();
    return;
  }
  document.getElementById('admin-login-screen').classList.add('hidden');
  document.getElementById('admin-workspace-screen').classList.remove('hidden');
  document.getElementById('ad-user-badge').innerText = `${adState.user.fullName} (${adState.user.role})`;

  // Chỉ ADMIN mới thấy mục Quản lý Tài khoản & Phân quyền (09)
  document.getElementById('adnav-users').classList.toggle('hidden', adState.user.role !== 'ADMIN');
  loadAdminData();
}

function switchAdminTab(tab) {
  adState.tab = tab;
  const labels = {
    dashboard: 'Dashboard', tours: 'Quản lý tour', departures: 'Lịch khởi hành',
    bookings: 'Quản lý đặt tour', guides: 'HDV & phân công', custom: 'Yêu cầu tour riêng',
    blogs: 'Quản lý blog', reports: 'Báo cáo', users: 'Tài khoản & phân quyền'
  };
  document.getElementById('ad-breadcrumb').innerText = labels[tab] || 'Dashboard';
  Object.keys(labels).forEach(k => {
    const el = document.getElementById(`adnav-${k}`);
    if (el) el.className = k === tab ? 'operator-nav-item active' : 'operator-nav-item';
  });
  if (adState.user.role !== 'ADMIN') document.getElementById('adnav-users').classList.add('hidden');
  loadAdminData();
}

function handleAdminSearch(val) {
  adState.search = val.toLowerCase();
  renderAdminTab();
}

async function loadAdminData() {
  const calls = [
    adFetch('/api/reports/dashboard').then(r => r.json()),
    adFetch('/api/tours').then(r => r.json()),
    adFetch('/api/bookings').then(r => r.json()),
    adFetch('/api/guides').then(r => r.json()),
    adFetch('/api/custom-tours').then(r => r.json()),
    adFetch('/api/blogs').then(r => r.json())
  ];
  if (adState.user?.role === 'ADMIN') {
    calls.push(adFetch('/api/users').then(r => r.json()));
  }

  const results = await Promise.all(calls);
  adState.dashboard = results[0].data;
  adState.tours = results[1].data?.items || [];
  adState.bookings = results[2].data || [];
  adState.guides = results[3].data || [];
  adState.customTours = results[4].data || [];
  adState.blogs = results[5].data || [];
  if (results[6]) adState.users = results[6].data || [];

  const att = adState.dashboard?.attention || {};
  const alertCount = (att.pending_holds_count || 0) + (att.unassigned_departures_count || 0) + (att.new_custom_tours_count || 0);
  document.getElementById('ad-alerts-badge').innerText = `Thông báo (${alertCount})`;

  renderAdminTab();
}

function renderAdminTab() {
  const root = document.getElementById('admin-content-root');
  const tab = adState.tab;
  const d = adState.dashboard || { metrics: {}, attention: {}, upcoming_departures: [], revenue_by_destination: [], low_booking_alerts: [] };
  const m = d.metrics || {};
  const q = adState.search;

  if (tab === 'dashboard') {
    root.innerHTML = `
      <div class="flex flex-wrap justify-between items-start gap-3 mb-6">
        <div><h1 class="text-2xl font-extrabold text-slate-900">Một ngày mới, nhiều hành trình mới.</h1><p class="text-xs text-slate-500 mt-1">Tổng quan hoạt động · Tháng 12/2026 · Dữ liệu thời gian thực</p></div>
        <button onclick="switchAdminTab('reports')" class="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-semibold">Xuất tổng quan</button>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div class="may-card p-5"><div class="text-xs text-slate-500">Doanh thu ghi nhận</div><div class="text-2xl font-extrabold mt-1">${fmtVND(m.total_revenue)}</div><div class="text-[11px] text-emerald-600 font-semibold mt-1">↑ Lấp đầy ${m.occupancy_rate || '0%'}</div></div>
        <div class="may-card p-5"><div class="text-xs text-slate-500">Đặt tour</div><div class="text-2xl font-extrabold mt-1">${m.total_bookings || 0}</div><div class="text-[11px] text-slate-500 mt-1">${m.confirmed_bookings || 0} đơn đã xác nhận</div></div>
        <div class="may-card p-5"><div class="text-xs text-slate-500">Khách sắp khởi hành</div><div class="text-2xl font-extrabold mt-1">${m.total_guests_upcoming || 0}</div><div class="text-[11px] text-slate-500 mt-1">Trên các lịch đang mở</div></div>
        <div class="may-card p-5"><div class="text-xs text-slate-500">Cần xử lý</div><div class="text-2xl font-extrabold mt-1">${(d.attention?.pending_holds_count || 0) + (d.attention?.new_custom_tours_count || 0)}</div><div class="text-[11px] text-slate-500 mt-1">${d.attention?.pending_holds_count || 0} chờ cọc · ${d.attention?.new_custom_tours_count || 0} tour riêng</div></div>
      </div>
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <div class="may-card p-5 lg:col-span-2">
          <div class="flex justify-between items-center mb-4"><h3 class="font-bold text-sm">Doanh thu theo tuần</h3><span class="text-xs text-slate-500">Tháng 12/2026</span></div>
          <div class="flex items-end justify-around h-44 pt-6 border-b border-slate-100">
            ${[['Tuần 1', 82, 'bg-slate-200'], ['Tuần 2', 97, 'bg-slate-200'], ['Tuần 3', 111, 'bg-slate-200'], ['Tuần 4', 138, 'bg-slate-900']].map(([lbl, val, cls]) => `
              <div class="flex flex-col items-center gap-2 w-16"><span class="text-xs font-bold">${val}tr</span><div class="w-12 rounded-t-xl ${cls}" style="height:${Math.round(val * 0.9)}px"></div><span class="text-[11px] text-slate-500">${lbl}</span></div>
            `).join('')}
          </div>
        </div>
        <div class="may-card p-5">
          <h3 class="font-bold text-sm mb-3">Cần bạn chú ý</h3>
          <div class="space-y-3 text-xs">
            <div onclick="switchAdminTab('bookings')" class="p-3 rounded-xl bg-slate-50 flex items-center gap-3 cursor-pointer hover:bg-slate-100"><span class="font-extrabold text-sm w-6">${String(d.attention?.pending_holds_count || 0).padStart(2, '0')}</span><div><div class="font-bold">Đơn đang chờ đặt cọc</div><div class="text-slate-500">Kiểm tra hạn giữ chỗ 15p</div></div></div>
            <div onclick="switchAdminTab('guides')" class="p-3 rounded-xl bg-slate-50 flex items-center gap-3 cursor-pointer hover:bg-slate-100"><span class="font-extrabold text-sm w-6">${String(d.attention?.unassigned_departures_count || 0).padStart(2, '0')}</span><div><div class="font-bold">Lịch chưa phân công HDV</div><div class="text-slate-500">Cần phân công trước ngày đi</div></div></div>
            <div onclick="switchAdminTab('custom')" class="p-3 rounded-xl bg-slate-50 flex items-center gap-3 cursor-pointer hover:bg-slate-100"><span class="font-extrabold text-sm w-6">${String(d.attention?.new_custom_tours_count || 0).padStart(2, '0')}</span><div><div class="font-bold">Yêu cầu tour riêng mới</div><div class="text-slate-500">Phản hồi trong 24 giờ</div></div></div>
          </div>
        </div>
      </div>
      <div class="may-card overflow-hidden">
        <div class="p-4 border-b border-slate-100 flex justify-between"><strong class="text-sm">Chuyến sắp khởi hành</strong><span class="text-xs text-slate-500">${d.upcoming_departures.length} lịch</span></div>
        <div class="overflow-x-auto"><table class="w-full text-left text-xs">
          <thead class="bg-slate-50 text-slate-500"><tr><th class="p-3.5">Mã chuyến</th><th class="p-3.5">Hành trình</th><th class="p-3.5">Khởi hành</th><th class="p-3.5">Số khách</th><th class="p-3.5">Hướng dẫn viên</th><th class="p-3.5 text-right">Thao tác</th></tr></thead>
          <tbody class="divide-y divide-slate-100">
            ${d.upcoming_departures.slice(0, 6).map(dep => `
              <tr><td class="p-3.5 font-bold">${dep.code}</td><td class="p-3.5 font-medium">${dep.tourName}</td><td class="p-3.5 text-slate-500">${fmtDate(dep.departureDate)}</td><td class="p-3.5">${dep.bookedSeats} / ${dep.maxSeats}</td><td class="p-3.5 ${dep.guideName ? '' : 'text-amber-600 font-semibold'}">${dep.guideName || 'Chưa phân công'}</td><td class="p-3.5 text-right"><button onclick="switchAdminTab('guides')" class="text-[#0066E6] font-semibold">${dep.guideName ? 'Xem →' : 'Phân công →'}</button></td></tr>
            `).join('')}
          </tbody>
        </table></div>
      </div>
    `;
  }

  else if (tab === 'tours') {
    const tours = adState.tours.filter(t => !q || t.name.toLowerCase().includes(q));
    root.innerHTML = `
      <div class="flex justify-between items-start mb-6">
        <div><h1 class="text-2xl font-extrabold">Quản lý tour</h1><p class="text-xs text-slate-500 mt-1">Danh mục hành trình, giá bán và trạng thái hiển thị.</p></div>
        <button onclick="openCreateTourModal()" class="may-btn-dark px-4 py-2.5 text-xs">+ Tạo tour mới</button>
      </div>
      <div class="may-card overflow-hidden">
        <div class="overflow-x-auto"><table class="w-full text-left text-xs">
          <thead class="bg-slate-50 text-slate-500"><tr><th class="p-3.5">Mã</th><th class="p-3.5">Tên hành trình</th><th class="p-3.5">Thời lượng</th><th class="p-3.5">Giá từ</th><th class="p-3.5">Lịch mở</th><th class="p-3.5">Trạng thái</th></tr></thead>
          <tbody class="divide-y divide-slate-100">
            ${tours.map(t => `<tr><td class="p-3.5 font-bold">${t.code || 'TR'}</td><td class="p-3.5 font-semibold">${t.name}</td><td class="p-3.5">${t.durationDays}N${t.durationNights}Đ</td><td class="p-3.5 font-bold text-[#0066E6]">${fmtVND(t.basePrice)}</td><td class="p-3.5">${t.departures?.length || 0} lịch</td><td class="p-3.5"><span class="bg-slate-100 px-2.5 py-1 rounded-lg font-semibold">${t.status || 'Đang mở bán'}</span></td></tr>`).join('')}
          </tbody>
        </table></div>
      </div>
    `;
  }

  else if (tab === 'departures') {
    const deps = d.upcoming_departures || [];
    root.innerHTML = `
      <div class="flex justify-between items-start mb-6">
        <div><h1 class="text-2xl font-extrabold">Quản lý lịch khởi hành</h1><p class="text-xs text-slate-500 mt-1">Kiểm soát số chỗ, hướng dẫn viên và tình trạng từng chuyến.</p></div>
        <button onclick="openCreateDepartureModal()" class="may-btn-dark px-4 py-2.5 text-xs">+ Thêm lịch</button>
      </div>
      <div class="may-card overflow-hidden"><div class="overflow-x-auto"><table class="w-full text-left text-xs">
        <thead class="bg-slate-50 text-slate-500"><tr><th class="p-3.5">Mã</th><th class="p-3.5">Hành trình</th><th class="p-3.5">Ngày đi – về</th><th class="p-3.5">Đã đặt / Tổng</th><th class="p-3.5">HDV</th><th class="p-3.5">Trạng thái</th></tr></thead>
        <tbody class="divide-y divide-slate-100">${deps.map(dep => `<tr><td class="p-3.5 font-bold">${dep.code}</td><td class="p-3.5">${dep.tourName}</td><td class="p-3.5">${fmtRange(dep.departureDate, dep.returnDate)}</td><td class="p-3.5">${dep.bookedSeats} / ${dep.maxSeats}</td><td class="p-3.5">${dep.guideName || 'Chưa phân công'}</td><td class="p-3.5"><span class="bg-slate-100 px-2.5 py-1 rounded-lg font-semibold">${dep.status}</span></td></tr>`).join('')}</tbody>
      </table></div></div>
    `;
  }

  else if (tab === 'bookings') {
    const bks = adState.bookings.filter(b => !q || b.bookingCode.toLowerCase().includes(q) || b.contactName.toLowerCase().includes(q));
    root.innerHTML = `
      <div class="mb-6"><h1 class="text-2xl font-extrabold">Quản lý đặt tour</h1><p class="text-xs text-slate-500 mt-1">Theo dõi đơn hàng, xác nhận đặt cọc và xử lý huỷ/hoàn tiền BR-03.</p></div>
      <div class="may-card overflow-hidden"><div class="overflow-x-auto"><table class="w-full text-left text-xs">
        <thead class="bg-slate-50 text-slate-500"><tr><th class="p-3.5">Mã đơn / Khách</th><th class="p-3.5">Tour</th><th class="p-3.5">Khách</th><th class="p-3.5">Tổng tiền</th><th class="p-3.5">Đã cọc</th><th class="p-3.5">Trạng thái</th><th class="p-3.5 text-right">Thao tác</th></tr></thead>
        <tbody class="divide-y divide-slate-100">${bks.map(b => `<tr><td class="p-3.5"><strong>${b.bookingCode}</strong> · ${b.contactName}<br><span class="text-slate-400">${b.contactPhone}</span></td><td class="p-3.5">${b.tour?.name || ''}</td><td class="p-3.5">${b.adultsCount + b.childrenCount}</td><td class="p-3.5 font-semibold">${fmtVND(b.totalAmount)}</td><td class="p-3.5 font-bold text-emerald-700">${fmtVND(b.depositAmount)}</td><td class="p-3.5"><span class="bg-slate-100 px-2.5 py-1 rounded-lg font-semibold">${b.status}</span></td><td class="p-3.5 text-right">${b.status !== 'CANCELLED' ? `<button onclick="adCancelBooking('${b.id}')" class="text-rose-600 font-semibold">Huỷ &amp; hoàn tiền</button>` : 'Đã huỷ'}</td></tr>`).join('')}</tbody>
      </table></div></div>
    `;
  }

  else if (tab === 'guides') {
    const guides = adState.guides;
    const deps = d.upcoming_departures || [];
    root.innerHTML = `
      <div class="mb-6"><h1 class="text-2xl font-extrabold">HDV &amp; phân công</h1><p class="text-xs text-slate-500 mt-1">Phân công lịch trình &amp; tự động cảnh báo trùng lịch (AC-07).</p></div>
      <div class="may-card overflow-hidden mb-6"><div class="overflow-x-auto"><table class="w-full text-left text-xs">
        <thead class="bg-slate-50 text-slate-500"><tr><th class="p-3.5">Họ tên / Mã HDV</th><th class="p-3.5">Chuyên tuyến</th><th class="p-3.5">Ngôn ngữ</th><th class="p-3.5">Chuyến phụ trách</th></tr></thead>
        <tbody class="divide-y divide-slate-100">${guides.map(g => `<tr><td class="p-3.5 font-semibold">${g.fullName} · ${g.code}</td><td class="p-3.5">${g.routes}</td><td class="p-3.5">${(g.languages || []).join(' · ')}</td><td class="p-3.5">${g.assignedCount || 0} chuyến</td></tr>`).join('')}</tbody>
      </table></div></div>
      <div class="may-card p-5">
        <h3 class="font-bold text-sm mb-3">Phân công nhanh</h3>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select id="ad-assign-dep" class="may-input text-xs">${deps.map(dep => `<option value="${dep.id}">${dep.code} · ${dep.tourName} (${fmtDate(dep.departureDate)})</option>`).join('')}</select>
          <select id="ad-assign-guide" class="may-input text-xs">${guides.map(g => `<option value="${g.id}">${g.fullName}</option>`).join('')}</select>
          <button onclick="adAssignGuide()" class="may-btn-dark py-2.5 text-xs">Xác nhận phân công</button>
        </div>
      </div>
    `;
  }

  else if (tab === 'custom') {
    root.innerHTML = `
      <div class="mb-6"><h1 class="text-2xl font-extrabold">Yêu cầu tour riêng</h1></div>
      <div class="may-card overflow-hidden"><div class="overflow-x-auto"><table class="w-full text-left text-xs">
        <thead class="bg-slate-50 text-slate-500"><tr><th class="p-3.5">Mã / Khách</th><th class="p-3.5">Hành trình</th><th class="p-3.5">Ngày</th><th class="p-3.5">Quy mô</th><th class="p-3.5">Ngân sách</th><th class="p-3.5">Trạng thái</th><th class="p-3.5 text-right">Thao tác</th></tr></thead>
        <tbody class="divide-y divide-slate-100">${adState.customTours.map(r => `<tr><td class="p-3.5 font-semibold">${r.requestCode} · ${r.contactName}</td><td class="p-3.5">${r.destination}</td><td class="p-3.5">${r.estimatedDate}</td><td class="p-3.5">${r.guestsCount}</td><td class="p-3.5">${r.budget}</td><td class="p-3.5"><span class="bg-slate-100 px-2.5 py-1 rounded-lg font-semibold">${r.status}</span></td><td class="p-3.5 text-right"><button onclick="adQuoteCustom('${r.id}')" class="text-[#0066E6] font-semibold">Báo giá →</button></td></tr>`).join('')}</tbody>
      </table></div></div>
    `;
  }

  else if (tab === 'blogs') {
    root.innerHTML = `
      <div class="flex justify-between items-start mb-6">
        <div><h1 class="text-2xl font-extrabold">Quản lý blog</h1></div>
        <button onclick="openCreateBlogModal()" class="may-btn-dark px-4 py-2.5 text-xs">+ Viết bài mới</button>
      </div>
      <div class="may-card overflow-hidden"><div class="overflow-x-auto"><table class="w-full text-left text-xs">
        <thead class="bg-slate-50 text-slate-500"><tr><th class="p-3.5">Tiêu đề</th><th class="p-3.5">Chuyên mục</th><th class="p-3.5">Tác giả</th><th class="p-3.5">Trạng thái</th><th class="p-3.5 text-right">Thao tác</th></tr></thead>
        <tbody class="divide-y divide-slate-100">${adState.blogs.map(p => `<tr><td class="p-3.5 font-semibold">${p.title}</td><td class="p-3.5">${p.category}</td><td class="p-3.5">${p.authorName}</td><td class="p-3.5"><span class="bg-slate-100 px-2.5 py-1 rounded-lg font-semibold">${p.status}</span></td><td class="p-3.5 text-right">${p.status !== 'Xuất bản' ? `<button onclick="adPublishBlog('${p.id}')" class="text-[#0066E6] font-semibold">Xuất bản →</button>` : '<span class="text-emerald-600 font-semibold">Đang hiển thị</span>'}</td></tr>`).join('')}</tbody>
      </table></div></div>
    `;
  }

  else if (tab === 'reports') {
    const byDest = d.revenue_by_destination || [];
    root.innerHTML = `
      <div class="mb-6"><h1 class="text-2xl font-extrabold">Báo cáo kinh doanh</h1></div>
      <div class="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-6">
        <div class="may-card p-5"><div class="text-xs text-slate-500">Doanh thu ghi nhận</div><div class="text-2xl font-extrabold mt-1">${fmtVND(m.total_revenue)}</div></div>
        <div class="may-card p-5"><div class="text-xs text-slate-500">Giá trị đơn TB</div><div class="text-2xl font-extrabold mt-1">${fmtVND(m.avg_order_value)}</div></div>
        <div class="may-card p-5"><div class="text-xs text-slate-500">Tỷ lệ lấp đầy</div><div class="text-2xl font-extrabold mt-1">${m.occupancy_rate || '0%'}</div></div>
        <div class="may-card p-5"><div class="text-xs text-slate-500">Tỷ lệ huỷ đơn</div><div class="text-2xl font-extrabold mt-1">${m.cancellation_rate || '0%'}</div></div>
      </div>
      <div class="may-card overflow-hidden"><div class="overflow-x-auto"><table class="w-full text-left text-xs">
        <thead class="bg-slate-50 text-slate-500"><tr><th class="p-3.5">Điểm đến</th><th class="p-3.5">Đơn đặt</th><th class="p-3.5">Số khách</th><th class="p-3.5">Doanh thu</th><th class="p-3.5">Tỷ lệ lấp đầy</th></tr></thead>
        <tbody class="divide-y divide-slate-100">${byDest.map(i => `<tr><td class="p-3.5 font-semibold">${i.destination}</td><td class="p-3.5">${i.orders}</td><td class="p-3.5">${i.guests}</td><td class="p-3.5 font-bold">${fmtVND(i.revenue)}</td><td class="p-3.5 font-bold text-[#0066E6]">${i.occupancyRate}%</td></tr>`).join('')}</tbody>
      </table></div></div>
    `;
  }

  else if (tab === 'users') {
    root.innerHTML = `
      <div class="flex justify-between items-start mb-6">
        <div><h1 class="text-2xl font-extrabold">Quản lý tài khoản &amp; phân quyền (Chỉ ADMIN)</h1><p class="text-xs text-slate-500 mt-1">Tạo và phân quyền ADMIN, OPERATOR, GUIDE, CUSTOMER.</p></div>
        <button onclick="openCreateUserModal()" class="may-btn-dark px-4 py-2.5 text-xs">+ Tạo tài khoản</button>
      </div>
      <div class="may-card overflow-hidden"><div class="overflow-x-auto"><table class="w-full text-left text-xs">
        <thead class="bg-slate-50 text-slate-500"><tr><th class="p-3.5">Họ tên</th><th class="p-3.5">Email</th><th class="p-3.5">SĐT</th><th class="p-3.5">Vai trò</th><th class="p-3.5 text-right">Đổi vai trò</th></tr></thead>
        <tbody class="divide-y divide-slate-100">
          ${adState.users.map(u => `
            <tr>
              <td class="p-3.5 font-semibold">${u.fullName}</td>
              <td class="p-3.5">${u.email}</td>
              <td class="p-3.5">${u.phone || '—'}</td>
              <td class="p-3.5"><span class="px-2.5 py-1 rounded-lg font-bold ${u.role === 'ADMIN' ? 'bg-sky-100 text-sky-800' : u.role === 'OPERATOR' ? 'bg-indigo-100 text-indigo-800' : u.role === 'GUIDE' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100'}">${u.role}</span></td>
              <td class="p-3.5 text-right">
                <select onchange="changeUserRole('${u.id}', this.value)" class="border border-slate-200 rounded-lg px-2 py-1 text-xs">
                  ${['CUSTOMER', 'GUIDE', 'OPERATOR', 'ADMIN'].map(r => `<option value="${r}" ${u.role === r ? 'selected' : ''}>${r}</option>`).join('')}
                </select>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table></div></div>
    `;
  }
}

async function adCancelBooking(id) {
  if (!confirm('Xác nhận huỷ đơn này (Hoàn 100% theo BR-03)?')) return;
  const res = await adFetch(`/api/bookings/${id}/cancel`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reason: 'OPERATOR_CANCELLED' }) });
  if (res.ok) loadAdminData();
}

async function adAssignGuide() {
  const res = await adFetch('/api/guides/assign', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ departure_id: document.getElementById('ad-assign-dep').value, guide_id: document.getElementById('ad-assign-guide').value })
  });
  const data = await res.json();
  alert(res.ok ? data.message : `⚠️ ${data.message}`);
  if (res.ok) loadAdminData();
}

async function adQuoteCustom(id) {
  const price = prompt('Nhập đơn giá báo cho khách (VND/khách):', '3850000');
  if (!price) return;
  const res = await adFetch(`/api/custom-tours/${id}/quote`, {
    method: 'PATCH', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ quotedPrice: Number(price), status: 'Đã gửi báo giá' })
  });
  if (res.ok) loadAdminData();
}

async function adPublishBlog(id) {
  const res = await adFetch(`/api/blogs/${id}/status`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'Xuất bản' }) });
  if (res.ok) loadAdminData();
}

async function changeUserRole(userId, role) {
  const res = await adFetch(`/api/users/${userId}/role`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ role }) });
  if (res.ok) loadAdminData();
}

function openCreateUserModal() {
  document.getElementById('ad-modal-body').innerHTML = `
    <h3 class="font-bold text-lg mb-4">Tạo tài khoản mới</h3>
    <div class="space-y-3 text-xs">
      <input id="nu-name" type="text" placeholder="Họ và tên" class="may-input">
      <input id="nu-email" type="email" placeholder="Email" class="may-input">
      <input id="nu-phone" type="text" placeholder="Số điện thoại" class="may-input">
      <input id="nu-pass" type="password" value="12345678" placeholder="Mật khẩu" class="may-input">
      <select id="nu-role" class="may-input"><option value="OPERATOR">OPERATOR (Điều hành)</option><option value="GUIDE">GUIDE (Hướng dẫn viên)</option><option value="ADMIN">ADMIN (Quản trị)</option><option value="CUSTOMER">CUSTOMER (Khách hàng)</option></select>
      <button onclick="submitNewUser()" class="may-btn-dark w-full py-3">Tạo tài khoản</button>
    </div>
  `;
  document.getElementById('ad-modal-backdrop').classList.remove('hidden');
}

async function submitNewUser() {
  const res = await adFetch('/api/users', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fullName: document.getElementById('nu-name').value, email: document.getElementById('nu-email').value, phone: document.getElementById('nu-phone').value, password: document.getElementById('nu-pass').value, role: document.getElementById('nu-role').value })
  });
  if (res.ok) { closeAdModal(); loadAdminData(); }
}

function openCreateTourModal() {
  document.getElementById('ad-modal-body').innerHTML = `
    <h3 class="font-bold text-lg mb-4">Tạo tour mới</h3>
    <div class="space-y-3 text-xs">
      <input id="nt-name" type="text" placeholder="Tên tour" class="may-input">
      <input id="nt-dest" type="text" placeholder="Điểm đến" class="may-input">
      <div class="grid grid-cols-2 gap-2"><input id="nt-days" type="number" value="3" class="may-input"><input id="nt-price" type="number" value="4990000" class="may-input"></div>
      <textarea id="nt-desc" rows="2" placeholder="Mô tả..." class="may-input"></textarea>
      <button onclick="submitNewTour()" class="may-btn-dark w-full py-3">Lưu tour</button>
    </div>
  `;
  document.getElementById('ad-modal-backdrop').classList.remove('hidden');
}

async function submitNewTour() {
  const res = await adFetch('/api/tours', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: document.getElementById('nt-name').value, destination: document.getElementById('nt-dest').value, durationDays: document.getElementById('nt-days').value, durationNights: Math.max(0, Number(document.getElementById('nt-days').value) - 1), basePrice: document.getElementById('nt-price').value, description: document.getElementById('nt-desc').value })
  });
  if (res.ok) { closeAdModal(); loadAdminData(); }
}

function openCreateDepartureModal() {
  document.getElementById('ad-modal-body').innerHTML = `
    <h3 class="font-bold text-lg mb-4">Thêm lịch khởi hành</h3>
    <div class="space-y-3 text-xs">
      <select id="nd-tour" class="may-input">${adState.tours.map(t => `<option value="${t.id}">${t.name}</option>`).join('')}</select>
      <div class="grid grid-cols-2 gap-2"><input id="nd-start" type="date" value="2026-12-28" class="may-input"><input id="nd-end" type="date" value="2026-12-30" class="may-input"></div>
      <div class="grid grid-cols-2 gap-2"><input id="nd-price" type="number" value="4290000" class="may-input"><input id="nd-seats" type="number" value="16" class="may-input"></div>
      <button onclick="submitNewDeparture()" class="may-btn-dark w-full py-3">Tạo lịch</button>
    </div>
  `;
  document.getElementById('ad-modal-backdrop').classList.remove('hidden');
}

async function submitNewDeparture() {
  const res = await adFetch('/api/departures', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tourId: document.getElementById('nd-tour').value, departureDate: document.getElementById('nd-start').value + 'T08:00:00Z', returnDate: document.getElementById('nd-end').value + 'T17:00:00Z', adultPrice: document.getElementById('nd-price').value, maxSeats: document.getElementById('nd-seats').value })
  });
  if (res.ok) { closeAdModal(); loadAdminData(); }
}

function openCreateBlogModal() {
  document.getElementById('ad-modal-body').innerHTML = `
    <h3 class="font-bold text-lg mb-4">Viết bài blog mới</h3>
    <div class="space-y-3 text-xs">
      <input id="nb-title" type="text" placeholder="Tiêu đề" class="may-input">
      <select id="nb-cat" class="may-input"><option>Điểm đến</option><option>Kinh nghiệm</option><option>Ẩm thực</option></select>
      <textarea id="nb-sum" rows="3" placeholder="Tóm tắt..." class="may-input"></textarea>
      <button onclick="submitNewBlog()" class="may-btn-dark w-full py-3">Đăng bài</button>
    </div>
  `;
  document.getElementById('ad-modal-backdrop').classList.remove('hidden');
}

async function submitNewBlog() {
  const res = await adFetch('/api/blogs', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: document.getElementById('nb-title').value, category: document.getElementById('nb-cat').value, summary: document.getElementById('nb-sum').value })
  });
  if (res.ok) { closeAdModal(); loadAdminData(); }
}

function closeAdModal() { document.getElementById('ad-modal-backdrop').classList.add('hidden'); }

window.onload = () => {
  if (adState.token && adState.user && ['ADMIN', 'OPERATOR'].includes(adState.user.role)) showWorkspace();
};

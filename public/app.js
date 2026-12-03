/**
 * Mây Travel & Mây AI - Client MVC View Controller
 * Kết nối trực tiếp toàn bộ 31 màn hình Figma với REST API Backend
 */

const state = {
  appMode: 'customer', // 'customer' | 'mayai' | 'operator' | 'guide'
  customerScreen: 'home', // 'home' | 'catalog' | 'filter' | 'detail' | 'booking_info' | 'payment' | 'success' | 'orders' | 'custom' | 'blog' | 'blog_detail' | 'account' | 'register'
  tours: [],
  selectedTour: null,
  selectedDeparture: null,
  bookingDraft: {
    adults: 2,
    children: 0,
    contactName: 'Nguyễn Minh Anh',
    contactPhone: '090 123 4567',
    contactEmail: 'minhanh@email.com',
    notes: ''
  },
  activeHold: null,
  holdTimerInterval: null,
  paymentGateway: 'VNPAY',
  filters: {
    departureCity: 'TP. Hồ Chí Minh',
    destination: 'Tất cả',
    category: 'Tất cả',
    budgetMax: 5000000,
    durationRange: '',
    onlyAvailable: true,
    sort: 'popular',
    search: ''
  },
  ordersTab: 'upcoming', // 'upcoming' | 'pending' | 'past'
  blogs: [],
  selectedBlog: null,
  blogCategory: 'Tất cả',
  customStyles: ['Nghỉ dưỡng'],
  user: JSON.parse(localStorage.getItem('may_customer_user') || 'null'),
  authToken: localStorage.getItem('may_customer_token') || null,
  loginNotice: '',
  pendingReturnScreen: null,
  roleTokens: {},
  // Mây AI Full Flow State
  mayAI: {
    sessionId: 'mayai-' + Date.now(),
    step: 'chat', // 'chat' | 'detail' | 'confirm' | 'payment' | 'success'
    messages: [],
    tripPlan: null,
    lastTours: [],
    selectedTour: null,
    selectedDeparture: null,
    adults: 4,
    children: 0,
    activeHold: null,
    timerInterval: null
  },
  // Operator State
  operatorTab: 'dashboard',
  operatorData: {
    dashboard: null,
    tours: [],
    bookings: [],
    guides: [],
    customTours: [],
    blogs: [],
    search: ''
  },
  // Guide State
  guideTab: 'schedule',
  guideTrips: [],
  selectedGuideTrip: null,
  guideFilter: 'all',
  guideSearch: ''
};

const fmtVND = (n) => Number(n || 0).toLocaleString('vi-VN') + 'đ';
const fmtDate = (iso) => iso ? new Date(iso).toLocaleDateString('vi-VN') : '';
const fmtRange = (d1, d2) => {
  if (!d1) return '';
  const a = new Date(d1);
  const b = d2 ? new Date(d2) : a;
  return `${String(a.getDate()).padStart(2, '0')} – ${String(b.getDate()).padStart(2, '0')}/${String(b.getMonth() + 1).padStart(2, '0')}/${b.getFullYear()}`;
};

async function getRoleToken(roleKey) {
  if (state.roleTokens[roleKey]) return state.roleTokens[roleKey];
  const creds = {
    operator: ['dieuhanh@maytravel.vn', 'operator123'],
    admin: ['admin@maytravel.vn', 'admin123'],
    guide: ['hainam@maytravel.vn', 'guide123']
  }[roleKey];
  if (!creds) return state.authToken;
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: creds[0], password: creds[1] })
  });
  const data = await res.json();
  if (data.status === 'success') {
    state.roleTokens[roleKey] = data.data.token;
    return data.data.token;
  }
  return null;
}

async function apiFetch(url, options = {}, roleOverride = null) {
  const token = roleOverride ? await getRoleToken(roleOverride) : state.authToken;
  const headers = { ...(options.headers || {}) };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return fetch(url, { ...options, headers });
}

// =========================================================================
// APP MODE SWITCHER
// =========================================================================
function switchAppMode(mode) {
  if (mode === 'operator') { window.location.href = '/admin'; return; }
  if (mode === 'guide') { window.location.href = '/guide'; return; }
  state.appMode = mode;
  ['customer', 'mayai'].forEach(m => {
    document.getElementById(`app-mode-${m}`).classList.add('hidden');
    const btn = document.getElementById(`mode-btn-${m}`);
    if (btn) {
      btn.className = m === mode
        ? 'px-3 py-1 rounded-lg text-xs font-semibold bg-sky-600 text-white whitespace-nowrap transition'
        : 'px-3 py-1 rounded-lg text-xs font-medium text-slate-300 hover:bg-slate-800 whitespace-nowrap transition';
    }
  });
  document.getElementById(`app-mode-${mode}`).classList.remove('hidden');

  if (mode === 'customer') renderCustomerScreen();
  if (mode === 'mayai') renderMayAIScreen();
}

// =========================================================================
// CUSTOMER APP NAVIGATION & SCREENS (Pages 9 - 20)
// =========================================================================
function navigateCustomer(screen, payload = null) {
  // Bảo vệ các màn hình yêu cầu khách đã đăng nhập (Đơn của tôi)
  if (screen === 'orders' && !state.authToken) {
    state.loginNotice = 'Vui lòng đăng nhập tài khoản khách hàng để xem đơn của bạn.';
    state.pendingReturnScreen = 'orders';
    screen = 'account';
  }
  state.customerScreen = screen;
  if (screen === 'detail' && payload) state.selectedTour = payload;
  if (screen === 'blog_detail' && payload) state.selectedBlog = payload;

  // Highlight Bottom Nav
  const mapNav = {
    home: 'home', catalog: 'home', filter: 'home', detail: 'home', booking_info: 'home', payment: 'home', success: 'home', blog: 'home', blog_detail: 'home',
    custom: 'custom',
    orders: 'orders',
    account: 'account', register: 'account'
  };
  const activeKey = mapNav[screen] || 'home';
  ['home', 'custom', 'orders', 'account'].forEach(k => {
    const btn = document.getElementById(`cnav-${k}`);
    const ind = document.getElementById(`cnav-ind-${k}`);
    if (k === activeKey) {
      btn.className = 'flex flex-col items-center gap-1 px-3 py-1 text-sky-600 font-semibold';
      ind.className = 'w-5 h-0.5 bg-sky-600 rounded-full mb-0.5';
    } else {
      btn.className = 'flex flex-col items-center gap-1 px-3 py-1 text-slate-500 font-medium';
      ind.className = 'w-5 h-0.5 bg-transparent rounded-full mb-0.5';
    }
  });

  renderCustomerScreen();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function fetchToursWithFilters() {
  const params = new URLSearchParams();
  if (state.filters.destination && state.filters.destination !== 'Tất cả') params.set('destination', state.filters.destination);
  if (state.filters.search) params.set('destination', state.filters.search);
  if (state.filters.category && state.filters.category !== 'Tất cả') params.set('category', state.filters.category);
  if (state.filters.budgetMax) params.set('budget_max', state.filters.budgetMax);
  if (state.filters.durationRange) params.set('duration_range', state.filters.durationRange);
  if (state.filters.onlyAvailable) params.set('only_available', 'true');
  if (state.filters.sort) params.set('sort', state.filters.sort);

  const res = await fetch(`/api/tours?${params.toString()}`);
  const data = await res.json();
  state.tours = data.data?.items || [];
  return state.tours;
}

async function renderCustomerScreen() {
  const root = document.getElementById('customer-screen-root');
  const s = state.customerScreen;

  if (s === 'home') {
    await fetchToursWithFilters();
    const featured = state.tours[0] || {};
    root.innerHTML = `
      <!-- Hero Banner Card (Page 9) -->
      <div class="relative rounded-2xl overflow-hidden h-52 mb-4 shadow-sm">
        <img src="${featured.featuredImage || 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=900'}" class="w-full h-full object-cover">
        <div class="absolute inset-0 bg-gradient-to-t from-slate-900/70 via-slate-900/20 to-transparent"></div>
        <span class="absolute top-3.5 left-3.5 bg-white/95 text-[#0066E6] text-[10px] font-bold tracking-wider px-3 py-1.5 rounded-xl uppercase shadow-sm">
          ĐI ĐỂ THẤY VIỆT NAM
        </span>
        <div class="absolute bottom-4 left-4 right-4 text-white">
          <h1 class="text-2xl font-extrabold leading-tight">Chạm biển xanh.<br>Chạm bình yên.</h1>
        </div>
      </div>

      <p class="text-sm text-slate-600 mb-3">Hành trình nhỏ, kỷ niệm lớn cùng Mây.</p>

      <!-- Search Card -->
      <div class="mb-5">
        <label class="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5">BẠN MUỐN ĐI ĐÂU?</label>
        <input id="home-search-input" type="text" value="${state.filters.search}" placeholder="Phú Quốc, Đà Lạt, Hội An…" class="may-input mb-2.5">
        <button onclick="handleHomeSearch()" class="may-btn-dark w-full py-3.5 text-sm">Khám phá chuyến đi</button>
      </div>

      <!-- Categories -->
      <div class="mb-6">
        <h3 class="font-bold text-base text-slate-900 mb-2.5">Đi đâu cùng Mây?</h3>
        <div class="grid grid-cols-3 gap-2">
          ${['Biển đảo', 'Núi rừng', 'Văn hóa'].map(cat => `
            <button onclick="selectCategory('${cat}')" class="may-chip ${state.filters.category === cat ? 'active' : ''} text-center py-2.5">${cat}</button>
          `).join('')}
        </div>
      </div>

      <!-- Most Popular -->
      <div class="mb-6">
        <div class="flex items-center justify-between mb-2.5">
          <h3 class="font-bold text-base text-slate-900">Được yêu thích nhất</h3>
          <button onclick="navigateCustomer('catalog')" class="text-xs font-semibold text-sky-600">Xem tất cả →</button>
        </div>
        ${featured.id ? renderTourCardHTML(featured) : ''}
      </div>

      <!-- Custom Tour Promo Card -->
      <div class="rounded-2xl p-5 mb-6" style="background: #EAF2FE;">
        <h3 class="font-bold text-base text-slate-900 mb-1">Một chuyến đi chỉ dành cho bạn</h3>
        <p class="text-xs text-slate-600 mb-3.5">Chọn nơi đến, Mây lo phần còn lại.</p>
        <button onclick="navigateCustomer('custom')" class="w-full py-3 rounded-xl bg-slate-300/80 hover:bg-slate-900 hover:text-white text-slate-800 font-semibold text-sm transition">
          Thiết kế tour riêng
        </button>
      </div>
    `;
  }

  else if (s === 'catalog') {
    await fetchToursWithFilters();
    const activeFilterCount = (state.filters.destination !== 'Tất cả' ? 1 : 0) + (state.filters.durationRange ? 1 : 0) + (state.filters.category !== 'Tất cả' ? 1 : 0);
    root.innerHTML = `
      <h1 class="text-2xl font-extrabold text-slate-900 mb-1">Khám phá tour</h1>
      <p class="text-sm text-slate-500 mb-4">Tìm một nơi mới, mang về nhiều kỷ niệm.</p>

      <input type="text" value="${state.filters.search}" onchange="state.filters.search=this.value; renderCustomerScreen()" placeholder="Bạn muốn đến đâu?" class="may-input mb-3">

      <div class="grid grid-cols-2 gap-2.5 mb-5">
        <button onclick="navigateCustomer('filter')" class="may-chip active text-center py-2.5">
          <i class="fa-solid fa-sliders mr-1"></i> Bộ lọc ${activeFilterCount > 0 ? '· ' + activeFilterCount : ''}
        </button>
        <button onclick="toggleCatalogSort()" class="may-chip text-center py-2.5">
          ${state.filters.sort === 'price_asc' ? 'Giá tăng dần ↑' : state.filters.sort === 'price_desc' ? 'Giá giảm dần ↓' : 'Phổ biến nhất'}
        </button>
      </div>

      <div class="text-sm font-bold text-slate-800 mb-3">${state.tours.length} tour phù hợp</div>

      <div class="space-y-4 mb-6">
        ${state.tours.length > 0 ? state.tours.map(t => renderTourCardHTML(t)).join('') : '<div class="may-card p-6 text-center text-sm text-slate-500">Không có tour phù hợp. Hãy nới điều kiện lọc nhé!</div>'}
      </div>
    `;
  }

  else if (s === 'filter') {
    root.innerHTML = `
      <div class="flex items-start justify-between mb-1">
        <h1 class="text-2xl font-extrabold text-slate-900">Lọc chuyến đi</h1>
        <button onclick="resetFilters()" class="text-xs font-semibold text-sky-600 mt-2">Xoá bộ lọc</button>
      </div>
      <p class="text-sm text-slate-500 mb-5">Cá nhân hoá kết quả theo nhu cầu của bạn.</p>

      <div class="space-y-5">
        <div>
          <label class="text-xs font-semibold text-slate-600 block mb-1.5">Khởi hành từ</label>
          <input type="text" value="${state.filters.departureCity}" onchange="state.filters.departureCity=this.value" class="may-input">
        </div>

        <div>
          <label class="text-xs font-semibold text-slate-600 block mb-2">Điểm đến</label>
          <div class="flex flex-wrap gap-2">
            ${['Tất cả', 'Phú Quốc', 'Đà Lạt', 'Đà Nẵng', 'Hạ Long', 'Quy Nhơn'].map(d => `
              <button onclick="state.filters.destination='${d}'; renderCustomerScreen()" class="may-chip ${state.filters.destination === d ? 'active' : ''}">${d}</button>
            `).join('')}
          </div>
        </div>

        <div>
          <label class="text-xs font-semibold text-slate-600 block mb-1">Ngân sách / khách tối đa</label>
          <div class="text-lg font-extrabold text-[#0066E6] mb-2">2.000.000đ — ${fmtVND(state.filters.budgetMax)}</div>
          <input type="range" min="2000000" max="6000000" step="250000" value="${state.filters.budgetMax}" oninput="state.filters.budgetMax=Number(this.value); this.previousElementSibling.innerText='2.000.000đ — ' + fmtVND(this.value)" class="w-full">
        </div>

        <div>
          <label class="text-xs font-semibold text-slate-600 block mb-2">Thời lượng</label>
          <div class="grid grid-cols-3 gap-2">
            ${[['1-2', '1–2 ngày'], ['3-4', '3–4 ngày'], ['5+', '5+ ngày']].map(([val, lbl]) => `
              <button onclick="state.filters.durationRange = state.filters.durationRange==='${val}'?'':'${val}'; renderCustomerScreen()" class="may-chip ${state.filters.durationRange === val ? 'active' : ''} text-center">${lbl}</button>
            `).join('')}
          </div>
        </div>

        <div>
          <label class="text-xs font-semibold text-slate-600 block mb-1.5">Tháng khởi hành</label>
          <input type="text" value="Tháng 12 / 2026" class="may-input">
        </div>

        <label class="flex items-center gap-2 text-sm font-semibold text-[#0066E6] cursor-pointer">
          <input type="checkbox" ${state.filters.onlyAvailable ? 'checked' : ''} onchange="state.filters.onlyAvailable=this.checked" class="w-4 h-4 accent-[#0066E6]">
          Chỉ hiển thị tour còn chỗ
        </label>

        <button onclick="navigateCustomer('catalog')" class="may-btn-dark w-full py-3.5 text-sm">Xem kết quả phù hợp</button>
      </div>
    `;
  }

  else if (s === 'detail') {
    const res = await fetch(`/api/tours/${state.selectedTour.id}`);
    const data = await res.json();
    const tour = data.data;
    state.selectedTour = tour;
    if (!state.selectedDeparture || !tour.departures.some(d => d.id === state.selectedDeparture.id)) {
      state.selectedDeparture = tour.departures[0] || null;
    }
    const dep = state.selectedDeparture;
    const estTotal = dep ? (dep.adultPrice * state.bookingDraft.adults) : tour.basePrice * 2;

    root.innerHTML = `
      <button onclick="navigateCustomer('catalog')" class="text-xs font-semibold text-slate-500 mb-3 inline-flex items-center gap-1">
        <i class="fa-solid fa-chevron-left"></i> Quay lại danh sách
      </button>

      <div class="relative rounded-2xl overflow-hidden h-52 mb-4">
        <img src="${tour.featuredImage}" class="w-full h-full object-cover">
        ${tour.badge ? `<span class="absolute top-3 left-3 bg-white/90 text-slate-700 text-[10px] font-bold px-3 py-1 rounded-lg uppercase">${tour.badge}</span>` : ''}
      </div>

      <h1 class="text-2xl font-extrabold text-slate-900 leading-tight mb-1.5">${tour.name}</h1>
      <p class="text-xs text-slate-500 mb-2">${tour.durationDays} ngày ${tour.durationNights} đêm · Khởi hành từ ${tour.departureCity || 'TP.HCM'}</p>
      <div class="text-xs font-semibold text-[#0066E6] mb-3">
        ${tour.rating || 4.9}/5 · ${tour.reviewsCount || 128} đánh giá &nbsp;|&nbsp; Đã có ${tour.bookedCustomersCount || 680} khách đi
      </div>

      <div class="text-2xl font-extrabold text-[#0066E6]">${fmtVND(dep ? dep.adultPrice : tour.basePrice)}</div>
      <div class="text-xs text-slate-500 mb-2">/ người lớn · Đã gồm thuế</div>
      <div class="text-xs font-semibold text-emerald-700 mb-5">${(tour.included || []).join(' · ')}</div>

      <h3 class="font-bold text-base text-slate-900 mb-2.5">Chọn ngày khởi hành</h3>
      <div class="space-y-2.5 mb-5">
        ${(tour.departures || []).map(d => {
          const isSel = dep && dep.id === d.id;
          return `
            <div onclick="selectCustomerDeparture('${d.id}')" class="may-card p-3.5 cursor-pointer flex items-center justify-between ${isSel ? 'border-[#0066E6] ring-1 ring-[#0066E6]' : ''}">
              <div class="flex items-center gap-3">
                <span class="w-4 h-4 rounded-full border-2 flex items-center justify-center ${isSel ? 'border-[#0066E6]' : 'border-slate-300'}">
                  ${isSel ? '<span class="w-2 h-2 rounded-full bg-[#0066E6]"></span>' : ''}
                </span>
                <div>
                  <div class="text-sm font-bold text-slate-900">${fmtRange(d.departureDate, d.returnDate)}</div>
                  <div class="text-xs text-slate-500">${fmtVND(d.adultPrice)} / khách</div>
                </div>
              </div>
              <span class="text-xs font-bold ${d.availableSeats > 3 ? 'text-slate-800' : 'text-rose-600'}">Còn ${d.availableSeats} chỗ</span>
            </div>
          `;
        }).join('')}
      </div>

      <div class="flex items-center gap-4 text-xs font-semibold text-[#0066E6] border-b border-slate-200 pb-2 mb-4">
        <span class="border-b-2 border-[#0066E6] pb-2 -mb-2.5">Lịch trình</span>
        <span class="text-slate-500 cursor-pointer" onclick="alert('Bao gồm: ${(tour.included || []).join(', ')}')">Bao gồm</span>
        <span class="text-slate-500 cursor-pointer" onclick="alert('Chính sách hoàn tiền BR-03:\\n• Trên 15 ngày: Hoàn 100%\\n• 8-15 ngày: Hoàn 70%\\n• 3-7 ngày: Hoàn 30%\\n• Dưới 3 ngày: 0%')">Chính sách</span>
      </div>

      <h3 class="font-bold text-lg text-slate-900 mb-3">Những ngày đầy nắng</h3>
      <div class="space-y-3 mb-6">
        ${(tour.itinerary || []).map((item, idx) => `
          <div class="flex items-start gap-3">
            <span class="w-7 h-7 rounded-lg bg-[#EAF2FE] text-[#0066E6] font-bold text-xs flex items-center justify-center flex-shrink-0">0${idx + 1}</span>
            <div>
              <div class="font-bold text-sm text-slate-900">${item.title}</div>
              <div class="text-xs text-slate-500">${item.subtitle || ''}</div>
            </div>
          </div>
        `).join('')}
      </div>

      <!-- Sticky Bottom CTA -->
      <div class="may-card p-3.5 sticky bottom-16 bg-white/95 backdrop-blur-sm">
        <div class="text-xs text-slate-500 mb-2">Đã chọn ${dep ? fmtDate(dep.departureDate) : ''} · ${state.bookingDraft.adults} người lớn</div>
        <button onclick="navigateCustomer('booking_info')" class="may-btn-dark w-full py-3.5 text-sm">
          Đặt tour · ${fmtVND(estTotal)}
        </button>
        <p class="text-[11px] text-slate-400 text-center mt-1.5">Xác nhận chỗ trước khi thanh toán</p>
      </div>
    `;
  }

  else if (s === 'booking_info') {
    const tour = state.selectedTour;
    const dep = state.selectedDeparture;
    const total = (state.bookingDraft.adults * dep.adultPrice) + (state.bookingDraft.children * (dep.childPrice || Math.round(dep.adultPrice * 0.7)));

    root.innerHTML = `
      <h1 class="text-2xl font-extrabold text-slate-900 mb-1">Thông tin đặt chỗ</h1>
      <div class="text-xs font-semibold text-slate-500 mb-4 flex items-center gap-2">
        <span class="text-[#0066E6]">01 Thông tin</span> — <span>02 Thanh toán</span>
      </div>

      <div class="may-card p-3 flex items-center gap-3 mb-5">
        <img src="${tour.featuredImage}" class="w-16 h-16 rounded-xl object-cover">
        <div>
          <div class="font-bold text-sm text-slate-900">${tour.name}</div>
          <div class="text-xs text-slate-500">${fmtRange(dep.departureDate, dep.returnDate)} · ${tour.durationDays}N${tour.durationNights}Đ</div>
          <div class="text-[11px] text-slate-400">Khởi hành từ ${tour.departureCity || 'TP.HCM'}</div>
        </div>
      </div>

      <h3 class="font-bold text-base text-slate-900 mb-3">Thông tin liên hệ</h3>
      <div class="space-y-3 mb-5">
        <div>
          <label class="text-xs font-semibold text-slate-600 block mb-1">Họ và tên *</label>
          <input id="bk-name" type="text" value="${state.bookingDraft.contactName}" class="may-input">
        </div>
        <div>
          <label class="text-xs font-semibold text-slate-600 block mb-1">Số điện thoại *</label>
          <input id="bk-phone" type="text" value="${state.bookingDraft.contactPhone}" class="may-input">
        </div>
        <div>
          <label class="text-xs font-semibold text-slate-600 block mb-1">Email nhận xác nhận *</label>
          <input id="bk-email" type="email" value="${state.bookingDraft.contactEmail}" class="may-input">
        </div>
      </div>

      <h3 class="font-bold text-base text-slate-900 mb-3">Số lượng khách</h3>
      <div class="may-card p-3.5 mb-3 flex items-center justify-between">
        <div>
          <div class="font-bold text-sm text-slate-900">Người lớn</div>
          <div class="text-xs text-slate-500">Từ 12 tuổi · ${fmtVND(dep.adultPrice)}</div>
        </div>
        <div class="flex items-center gap-3 text-base font-bold">
          <button onclick="adjustGuests('adults', -1)" class="w-7 h-7 rounded-lg bg-slate-100 text-[#0066E6]">−</button>
          <span class="w-4 text-center">${state.bookingDraft.adults}</span>
          <button onclick="adjustGuests('adults', 1)" class="w-7 h-7 rounded-lg bg-slate-100 text-[#0066E6]">+</button>
        </div>
      </div>

      <div class="may-card p-3.5 mb-4 flex items-center justify-between">
        <div>
          <div class="font-bold text-sm text-slate-900">Trẻ em (2–11 tuổi)</div>
          <div class="text-xs text-slate-500">${fmtVND(dep.childPrice || Math.round(dep.adultPrice * 0.7))}</div>
        </div>
        <div class="flex items-center gap-3 text-base font-bold">
          <button onclick="adjustGuests('children', -1)" class="w-7 h-7 rounded-lg bg-slate-100 text-[#0066E6]">−</button>
          <span class="w-4 text-center">${state.bookingDraft.children}</span>
          <button onclick="adjustGuests('children', 1)" class="w-7 h-7 rounded-lg bg-slate-100 text-[#0066E6]">+</button>
        </div>
      </div>

      <div class="mb-5">
        <label class="text-xs font-semibold text-slate-600 block mb-1">Ghi chú cho chuyến đi</label>
        <input id="bk-notes" type="text" value="${state.bookingDraft.notes}" placeholder="Ví dụ: Ăn chay, phòng giường đôi…" class="may-input">
      </div>

      <div class="may-card p-4 bg-white">
        <div class="flex items-center justify-between mb-3">
          <span class="text-sm font-semibold text-slate-700">Tổng cộng · ${state.bookingDraft.adults + state.bookingDraft.children} khách</span>
          <span class="text-xl font-extrabold text-[#0066E6]">${fmtVND(total)}</span>
        </div>
        <button onclick="submitCustomerHoldBooking()" class="may-btn-dark w-full py-3.5 text-sm">Tiếp tục thanh toán</button>
        <p class="text-[11px] text-slate-400 text-center mt-1.5">Bạn chưa bị trừ tiền ở bước này.</p>
      </div>
    `;
  }

  else if (s === 'payment') {
    const h = state.activeHold;
    const tour = state.selectedTour;
    const dep = state.selectedDeparture;
    root.innerHTML = `
      <h1 class="text-2xl font-extrabold text-slate-900 mb-1">Thanh toán</h1>
      <div class="text-xs font-semibold text-slate-500 mb-4 flex items-center gap-2">
        <span>01 Thông tin</span> — <span class="text-[#0066E6]">02 Thanh toán</span>
      </div>

      <div class="rounded-2xl p-3.5 mb-4 text-sm font-bold text-[#0066E6] text-center" style="background: #EAF2FE;">
        Chỗ của bạn đang được giữ trong <span id="cust-hold-timer" class="font-mono text-base">15:00</span>
      </div>

      <div class="mb-4">
        <h3 class="font-bold text-lg text-slate-900">${tour.name}</h3>
        <p class="text-xs text-slate-500">${fmtDate(dep.departureDate)} · ${state.bookingDraft.adults} người lớn · Mã tạm ${h.booking_code}</p>
      </div>

      <div class="may-card p-4 space-y-2.5 text-sm mb-3">
        <div class="flex justify-between"><span class="text-slate-600">${state.bookingDraft.adults} người lớn × ${fmtVND(dep.adultPrice)}</span><strong>${fmtVND(h.pricing.total_amount)}</strong></div>
        <div class="flex justify-between"><span class="text-slate-600">Thuế và phí</span><strong>Đã bao gồm</strong></div>
        <div class="flex justify-between pt-2 border-t border-slate-100"><span class="font-bold">Tổng giá trị đơn</span><strong>${fmtVND(h.pricing.total_amount)}</strong></div>
        <div class="flex justify-between text-[#0066E6] font-bold"><span>Đặt cọc hôm nay (30%)</span><span>${fmtVND(h.pricing.deposit_required)}</span></div>
      </div>

      <p class="text-xs text-slate-500 mb-5">Còn lại ${fmtVND(h.pricing.remaining_amount)} · Thanh toán trước ${fmtDate(dep.bookingDeadline)}</p>

      <h3 class="font-bold text-base text-slate-900 mb-2.5">Chọn phương thức</h3>
      <div class="space-y-2.5 mb-4">
        <div onclick="state.paymentGateway='PAYOS'; renderCustomerScreen()" class="may-card p-3.5 cursor-pointer flex items-start gap-3 ${state.paymentGateway === 'PAYOS' ? 'border-[#0066E6] ring-1 ring-[#0066E6]' : ''}">
          <span class="w-4 h-4 mt-0.5 rounded-full border-2 flex items-center justify-center ${state.paymentGateway === 'PAYOS' ? 'border-[#0066E6]' : 'border-slate-300'}">
            ${state.paymentGateway === 'PAYOS' ? '<span class="w-2 h-2 rounded-full bg-[#0066E6]"></span>' : ''}
          </span>
          <div>
            <div class="font-bold text-sm text-slate-900">Chuyển khoản ngân hàng (VietQR)</div>
            <div class="text-xs text-slate-500">Quét mã VietQR, xác nhận tự động</div>
          </div>
        </div>
        <div onclick="state.paymentGateway='VNPAY'; renderCustomerScreen()" class="may-card p-3.5 cursor-pointer flex items-start gap-3 ${state.paymentGateway === 'VNPAY' ? 'border-[#0066E6] ring-1 ring-[#0066E6]' : ''}">
          <span class="w-4 h-4 mt-0.5 rounded-full border-2 flex items-center justify-center ${state.paymentGateway === 'VNPAY' ? 'border-[#0066E6]' : 'border-slate-300'}">
            ${state.paymentGateway === 'VNPAY' ? '<span class="w-2 h-2 rounded-full bg-[#0066E6]"></span>' : ''}
          </span>
          <div>
            <div class="font-bold text-sm text-slate-900">Thẻ ATM / VNPay / MoMo</div>
            <div class="text-xs text-slate-500">Thanh toán an toàn qua cổng bảo mật</div>
          </div>
        </div>
      </div>

      <label class="flex items-start gap-2 text-xs text-slate-600 mb-4 cursor-pointer">
        <input type="checkbox" checked id="cust-terms" class="mt-0.5 accent-[#0066E6]">
        <span>Tôi đồng ý điều khoản đặt tour và chính sách huỷ / hoàn tiền.</span>
      </label>

      <button onclick="completeCustomerDeposit()" class="may-btn-dark w-full py-3.5 text-sm">
        Thanh toán đặt cọc · ${fmtVND(h.pricing.deposit_required)}
      </button>
      <p class="text-[11px] text-slate-400 text-center mt-2">Kết nối bảo mật · Không lưu thông tin thẻ</p>
    `;
    startCountdownTimer(h.hold_expires_at, 'cust-hold-timer');
  }

  else if (s === 'success') {
    const h = state.activeHold;
    const tour = state.selectedTour;
    const dep = state.selectedDeparture;
    root.innerHTML = `
      <div class="text-center pt-4 pb-6">
        <div class="w-14 h-14 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-2xl mx-auto mb-3">
          <i class="fa-solid fa-check"></i>
        </div>
        <h1 class="text-2xl font-extrabold text-slate-900 mb-1">Đặt cọc thành công!</h1>
        <p class="text-xs text-slate-500 mb-5">${tour.destination} đang chờ bạn. Mây đã xác nhận ${state.bookingDraft.adults + state.bookingDraft.children} chỗ cho nhóm mình.</p>

        <div class="may-card p-4 text-left space-y-2.5 text-xs mb-4">
          <div class="flex justify-between items-center pb-2 border-b border-slate-100">
            <strong class="text-sm font-mono">${h.booking_code}</strong>
            <span class="bg-emerald-50 text-emerald-700 font-bold px-2.5 py-1 rounded-lg">Đã cọc 30%</span>
          </div>
          <div class="font-bold text-sm text-slate-900">${tour.name}</div>
          <div class="flex justify-between text-slate-600"><span>Ngày đi – về</span><strong>${fmtRange(dep.departureDate, dep.returnDate)}</strong></div>
          <div class="flex justify-between text-slate-600"><span>Số khách</span><strong>${state.bookingDraft.adults} người lớn · ${state.bookingDraft.children} trẻ em</strong></div>
          <div class="flex justify-between text-slate-600"><span>Tổng tiền</span><strong>${fmtVND(h.pricing.total_amount)}</strong></div>
          <div class="flex justify-between text-slate-600"><span>Đã thanh toán</span><strong class="text-[#0066E6]">${fmtVND(h.pricing.deposit_required)}</strong></div>
        </div>

        <div class="may-card p-4 text-left bg-slate-50 mb-4">
          <div class="text-[11px] font-bold text-slate-400 uppercase mb-1">CÒN LẠI CẦN THANH TOÁN</div>
          <div class="text-xl font-extrabold text-slate-900 mb-1">${fmtVND(h.pricing.remaining_amount)}</div>
          <p class="text-xs text-slate-500">Hạn thanh toán: ${fmtDate(dep.bookingDeadline)}. Mây sẽ gửi email nhắc bạn trước hạn.</p>
        </div>

        <p class="text-xs text-slate-500 mb-4"><i class="fa-regular fa-envelope mr-1"></i> Xác nhận đã gửi đến ${state.bookingDraft.contactEmail}</p>
        <button onclick="navigateCustomer('orders')" class="may-btn-dark w-full py-3.5 text-sm mb-2">Xem đơn của tôi</button>
        <button onclick="navigateCustomer('home')" class="text-xs font-semibold text-slate-500 py-2">Về trang chủ</button>
      </div>
    `;
  }

  else if (s === 'orders') {
    const res = await apiFetch('/api/bookings');
    if (res.status === 401) {
      logoutCustomer();
      state.loginNotice = 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
      navigateCustomer('account');
      return;
    }
    const data = await res.json();
    const all = data.data || [];
    const upcoming = all.filter(b => b.status === 'DEPOSITED' || b.status === 'PAID_FULL');
    const pending = all.filter(b => b.status === 'PENDING_HOLD');
    const past = all.filter(b => b.status === 'CANCELLED' || b.status === 'HOLD_EXPIRED');

    const shown = state.ordersTab === 'upcoming' ? upcoming : state.ordersTab === 'pending' ? pending : past;

    root.innerHTML = `
      <h1 class="text-2xl font-extrabold text-slate-900 mb-1">Đơn của tôi</h1>
      <p class="text-sm text-slate-500 mb-4">Mỗi hành trình, một câu chuyện đáng nhớ.</p>

      <div class="flex items-center gap-4 text-xs font-semibold mb-4">
        <button onclick="state.ordersTab='upcoming'; renderCustomerScreen()" class="${state.ordersTab === 'upcoming' ? 'text-[#0066E6] font-bold' : 'text-slate-500'}">Sắp đi (${upcoming.length})</button>
        <button onclick="state.ordersTab='pending'; renderCustomerScreen()" class="${state.ordersTab === 'pending' ? 'text-[#0066E6] font-bold' : 'text-slate-500'}">Chờ thanh toán (${pending.length})</button>
        <button onclick="state.ordersTab='past'; renderCustomerScreen()" class="${state.ordersTab === 'past' ? 'text-[#0066E6] font-bold' : 'text-slate-500'}">Đã huỷ / Hết hạn (${past.length})</button>
      </div>

      <div class="space-y-4 mb-5">
        ${shown.length > 0 ? shown.map(b => `
          <div class="may-card overflow-hidden">
            ${b.tour?.featuredImage ? `<img src="${b.tour.featuredImage}" class="w-full h-36 object-cover">` : ''}
            <div class="p-4">
              <div class="text-[11px] font-bold uppercase tracking-wider mb-1 ${b.status === 'DEPOSITED' || b.status === 'PAID_FULL' ? 'text-emerald-700' : 'text-amber-600'}">
                ${b.status === 'DEPOSITED' ? 'ĐÃ XÁC NHẬN' : b.status === 'PAID_FULL' ? 'ĐÃ THANH TOÁN ĐỦ' : b.status}
              </div>
              <h3 class="font-bold text-base text-slate-900 mb-1">${b.tour?.name || 'Tour du lịch'}</h3>
              <div class="text-xs text-slate-500 mb-2">${b.bookingCode} · ${b.departure ? fmtRange(b.departure.departureDate, b.departure.returnDate) : ''} · ${b.adultsCount + b.childrenCount} khách</div>
              <div class="text-sm font-bold text-[#0066E6] mb-1">Đã cọc ${fmtVND(b.depositAmount)} / ${fmtVND(b.totalAmount)}</div>
              <div class="text-xs text-slate-500 mb-3">Thanh toán còn lại trước ${b.departure ? fmtDate(b.departure.bookingDeadline) : ''}</div>
              <div class="flex gap-2">
                <button onclick="alert('Mã đặt chỗ: ${b.bookingCode}\\nKhách: ${b.contactName} (${b.contactPhone})\\nTrạng thái: ${b.status}')" class="flex-1 py-2.5 rounded-xl bg-slate-200/80 text-slate-800 text-xs font-semibold">Xem chi tiết &amp; vé điện tử</button>
                ${b.status === 'DEPOSITED' ? `<button onclick="payRemainingBalance('${b.bookingCode}', ${b.remainingAmount})" class="px-3 py-2.5 rounded-xl bg-[#0066E6] text-white text-xs font-semibold">Thanh toán nốt</button>` : ''}
                ${(b.status === 'DEPOSITED' || b.status === 'PENDING_HOLD') ? `<button onclick="cancelCustomerBooking('${b.id}')" class="px-3 py-2.5 rounded-xl bg-rose-50 text-rose-600 text-xs font-semibold">Huỷ</button>` : ''}
              </div>
            </div>
          </div>
        `).join('') : '<div class="may-card p-6 text-center text-sm text-slate-500">Chưa có đơn hàng nào trong mục này.</div>'}
      </div>

      <div class="rounded-2xl p-4 mb-4" style="background: #EAF2FE;">
        <h4 class="font-bold text-sm text-slate-900 mb-1">Chuyến đi đang đến gần!</h4>
        <p class="text-xs text-slate-600 mb-2">Chuẩn bị giấy tờ tuỳ thân và kiểm tra điểm đón trước ngày khởi hành.</p>
        <button onclick="navigateCustomer('blog')" class="text-xs font-bold text-[#0066E6]">Xem hướng dẫn chuẩn bị →</button>
      </div>

      <button onclick="openFloatingMayAI()" class="w-full text-center text-xs font-bold text-[#0066E6] py-2">Cần hỗ trợ? Chat cùng Mây</button>
    `;
  }

  else if (s === 'custom') {
    root.innerHTML = `
      <h1 class="text-2xl font-extrabold text-slate-900 mb-1">Tour thiết kế riêng</h1>
      <p class="text-sm text-slate-500 mb-4">Bạn kể mong muốn, Mây lên hành trình.</p>

      <div class="rounded-2xl overflow-hidden h-40 mb-4">
        <img src="https://images.unsplash.com/photo-1528127269322-539801943592?w=900" class="w-full h-full object-cover">
      </div>

      <div class="space-y-3.5 mb-6">
        <div>
          <label class="text-xs font-semibold text-slate-600 block mb-1">Bạn muốn khám phá nơi nào? *</label>
          <input id="ct-dest" type="text" placeholder="Hạ Long, Ninh Bình…" class="may-input">
        </div>
        <div>
          <label class="text-xs font-semibold text-slate-600 block mb-1">Ngày dự kiến *</label>
          <input id="ct-date" type="text" value="18/12/2026 — 20/12/2026" class="may-input">
        </div>
        <div>
          <label class="text-xs font-semibold text-slate-600 block mb-1">Số khách *</label>
          <input id="ct-guests" type="text" value="8 người lớn · 2 trẻ em" class="may-input">
        </div>
        <div>
          <label class="text-xs font-semibold text-slate-600 block mb-1">Ngân sách / khách</label>
          <input id="ct-budget" type="text" value="3.000.000đ — 5.000.000đ" class="may-input">
        </div>
        <div>
          <label class="text-xs font-semibold text-slate-600 block mb-1.5">Phong cách chuyến đi</label>
          <div class="grid grid-cols-3 gap-2">
            ${['Nghỉ dưỡng', 'Khám phá', 'Gia đình'].map(st => `
              <button onclick="toggleCustomStyle('${st}')" class="may-chip may-chip-blue ${state.customStyles.includes(st) ? 'active' : ''} text-center text-xs">
                ${state.customStyles.includes(st) ? '✓ ' : ''}${st}
              </button>
            `).join('')}
          </div>
        </div>
        <div>
          <label class="text-xs font-semibold text-slate-600 block mb-1">Số điện thoại nhận tư vấn *</label>
          <input id="ct-phone" type="text" value="${state.bookingDraft.contactPhone}" class="may-input">
        </div>
        <div>
          <label class="text-xs font-semibold text-slate-600 block mb-1">Mong muốn khác</label>
          <textarea id="ct-notes" rows="2" placeholder="Gia đình có trẻ nhỏ, ưu tiên lịch trình nhẹ…" class="may-input"></textarea>
        </div>

        <button onclick="submitCustomTourRequest()" class="may-btn-dark w-full py-3.5 text-sm">Gửi yêu cầu thiết kế</button>
        <p class="text-[11px] text-slate-400 text-center">Tư vấn miễn phí · Phản hồi trong 24 giờ</p>
      </div>
    `;
  }

  else if (s === 'blog') {
    const res = await fetch(`/api/blogs?category=${encodeURIComponent(state.blogCategory)}&status=Xuất bản`);
    const data = await res.json();
    state.blogs = data.data || [];
    const mainPost = state.blogs[0];
    const restPosts = state.blogs.slice(1);

    root.innerHTML = `
      <h1 class="text-2xl font-extrabold text-slate-900 mb-1">Chuyện những chuyến đi</h1>
      <p class="text-sm text-slate-500 mb-4">Một chút cảm hứng cho hành trình sắp tới.</p>

      <input type="text" placeholder="Tìm kinh nghiệm, điểm đến…" class="may-input mb-3">

      <div class="flex items-center gap-4 text-xs font-semibold mb-4">
        ${['Tất cả', 'Điểm đến', 'Kinh nghiệm', 'Ẩm thực'].map(cat => `
          <button onclick="state.blogCategory='${cat}'; renderCustomerScreen()" class="${state.blogCategory === cat ? 'text-[#0066E6] font-bold' : 'text-slate-500'}">${cat}</button>
        `).join('')}
      </div>

      ${mainPost ? `
        <div onclick="openBlogDetail('${mainPost.id}')" class="cursor-pointer mb-6">
          <div class="rounded-2xl overflow-hidden h-48 mb-3">
            <img src="${mainPost.coverImage}" class="w-full h-full object-cover">
          </div>
          <div class="text-[11px] font-bold text-amber-600 uppercase mb-1">${mainPost.category} · ${mainPost.readTime}</div>
          <h2 class="text-xl font-extrabold text-slate-900 leading-snug mb-1.5">${mainPost.title}</h2>
          <p class="text-xs text-slate-600 mb-2">${mainPost.summary}</p>
          <div class="text-[11px] text-slate-400">${mainPost.authorName} · ${fmtDate(mainPost.publishedAt)}</div>
        </div>
      ` : ''}

      <div class="space-y-3 mb-6">
        ${restPosts.map(p => `
          <div onclick="openBlogDetail('${p.id}')" class="may-card p-3 flex items-center gap-3 cursor-pointer">
            <img src="${p.coverImage}" class="w-20 h-16 rounded-xl object-cover flex-shrink-0">
            <div>
              <div class="font-bold text-sm text-slate-900 leading-snug mb-1">${p.title}</div>
              <div class="text-[11px] text-slate-400">${p.category} · ${p.readTime}</div>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }

  else if (s === 'blog_detail') {
    const post = state.selectedBlog;
    root.innerHTML = `
      <button onclick="navigateCustomer('blog')" class="text-xs font-bold text-[#0066E6] mb-3 inline-flex items-center gap-1">
        ← Cẩm nang du lịch
      </button>

      <h1 class="text-2xl font-extrabold text-slate-900 leading-tight mb-2">${post.title}</h1>
      <p class="text-xs text-slate-500 mb-4">${post.authorName} · ${fmtDate(post.publishedAt)} · ${post.readTime}</p>

      <div class="rounded-2xl overflow-hidden h-48 mb-4">
        <img src="${post.coverImage}" class="w-full h-full object-cover">
      </div>

      <div class="space-y-4 text-sm text-slate-700 leading-relaxed mb-5">
        ${(post.content || []).map(sec => `
          <div>
            ${sec.heading ? `<h3 class="font-bold text-base text-slate-900 mb-1">${sec.heading}</h3>` : ''}
            <p>${sec.body}</p>
          </div>
        `).join('')}
      </div>

      ${post.tip ? `
        <div class="rounded-2xl p-4 mb-5" style="background: #EAF2FE;">
          <div class="text-[11px] font-bold text-[#0066E6] uppercase mb-1">MẸO NHỎ TỪ MÂY</div>
          <p class="text-xs text-slate-700 leading-relaxed">${post.tip}</p>
        </div>
      ` : ''}

      ${post.linkedTour ? `
        <div class="may-card p-4 mb-4">
          <h4 class="font-bold text-base text-slate-900 mb-1">Mang câu chuyện thành chuyến đi</h4>
          <p class="text-xs text-slate-500 mb-3">${post.linkedTour.name} · ${post.linkedTour.durationDays}N${post.linkedTour.durationNights}Đ · Từ ${fmtVND(post.linkedTour.basePrice)}</p>
          <button onclick="openCustomerTourById('${post.linkedTour.id}')" class="w-full py-3 rounded-xl bg-slate-200 hover:bg-slate-900 hover:text-white text-slate-800 font-semibold text-xs transition">
            Khám phá tour ${post.linkedTour.destination}
          </button>
        </div>
      ` : ''}
    `;
  }

  else if (s === 'account') {
    if (state.user && state.authToken) {
      root.innerHTML = `
        <h1 class="text-2xl font-extrabold text-slate-900 mb-4">Tài khoản của tôi</h1>
        <div class="may-card p-5 mb-4">
          <div class="font-bold text-lg text-slate-900">${state.user.fullName}</div>
          <div class="text-xs text-slate-500 mb-2">${state.user.email} · ${state.user.phone || ''}</div>
          <span class="text-[11px] font-bold bg-[#EAF2FE] text-[#0066E6] px-2.5 py-1 rounded-lg">${state.user.role}</span>
        </div>
        <button onclick="logoutCustomer()" class="w-full py-3 rounded-xl bg-rose-50 text-rose-600 font-semibold text-sm mb-4">Đăng xuất</button>
        <div class="may-card p-4 text-xs text-slate-500 flex justify-between">
          <a href="/admin" class="font-semibold text-[#0066E6]">Cổng Điều hành / Admin →</a>
          <a href="/guide" class="font-semibold text-[#0066E6]">Cổng Hướng dẫn viên →</a>
        </div>
      `;
      return;
    }

    root.innerHTML = `
      <div class="rounded-2xl overflow-hidden h-36 mb-4">
        <img src="https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=900" class="w-full h-full object-cover">
      </div>
      <h1 class="text-2xl font-extrabold text-slate-900 mb-1">Chào bạn, Mây đây!</h1>
      <p class="text-xs text-slate-500 mb-4">Đăng nhập tài khoản khách hàng để đặt tour, thanh toán cọc và quản lý đơn.</p>

      ${state.loginNotice ? `<div class="mb-3 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium">${state.loginNotice}</div>` : ''}

      <div class="space-y-3 mb-4">
        <div>
          <label class="text-xs font-semibold text-slate-600 block mb-1">Email hoặc số điện thoại</label>
          <input id="login-email" type="email" placeholder="minhanh@email.com" class="may-input">
        </div>
        <div>
          <label class="text-xs font-semibold text-slate-600 block mb-1">Mật khẩu</label>
          <input id="login-pass" type="password" onkeypress="if(event.key==='Enter') handleCustomerLogin()" placeholder="••••••••" class="may-input">
        </div>
      </div>

      <button onclick="handleCustomerLogin()" class="may-btn-dark w-full py-3.5 text-sm mb-3">Đăng nhập</button>
      <button onclick="document.getElementById('login-email').value='minhanh@email.com'; document.getElementById('login-pass').value='customer123';" class="w-full py-2.5 rounded-xl bg-[#EAF2FE] text-[#0066E6] text-xs font-semibold mb-3">Điền nhanh tài khoản khách mẫu (Minh Anh)</button>
      <button onclick="navigateCustomer('register')" class="w-full text-center text-xs font-bold text-[#0066E6] py-2">Chưa có tài khoản? Đăng ký ngay</button>
      <button onclick="navigateCustomer('home')" class="w-full text-center text-xs text-slate-500 py-2">Tiếp tục khám phá không cần đăng nhập</button>
    `;
  }

  else if (s === 'register') {
    root.innerHTML = `
      <h1 class="text-2xl font-extrabold text-slate-900 mb-1">Bắt đầu cùng Mây</h1>
      <p class="text-xs text-slate-500 mb-5">Tạo tài khoản, lưu giữ mọi hành trình.</p>

      <div class="space-y-3 mb-4">
        <div><label class="text-xs font-semibold text-slate-600 block mb-1">Họ và tên *</label><input id="reg-name" type="text" placeholder="Nhập họ và tên của bạn" class="may-input"></div>
        <div><label class="text-xs font-semibold text-slate-600 block mb-1">Email *</label><input id="reg-email" type="email" placeholder="ban@email.com" class="may-input"></div>
        <div><label class="text-xs font-semibold text-slate-600 block mb-1">Số điện thoại *</label><input id="reg-phone" type="text" placeholder="Nhập số điện thoại" class="may-input"></div>
        <div><label class="text-xs font-semibold text-slate-600 block mb-1">Mật khẩu *</label><input id="reg-pass" type="password" placeholder="Tối thiểu 8 ký tự, có chữ và số" class="may-input"></div>
      </div>

      <button onclick="handleCustomerRegister()" class="may-btn-dark w-full py-3.5 text-sm mb-3">Tạo tài khoản</button>
      <button onclick="navigateCustomer('account')" class="w-full text-center text-xs font-bold text-[#0066E6] py-2">Đã có tài khoản? Đăng nhập</button>
    `;
  }
}

function renderTourCardHTML(t) {
  return `
    <div onclick="openCustomerTourById('${t.id}')" class="may-card overflow-hidden cursor-pointer hover:shadow-md transition">
      <img src="${t.featuredImage}" class="w-full h-44 object-cover">
      <div class="p-4">
        <h4 class="font-bold text-base text-slate-900 mb-1">${t.name}</h4>
        <div class="text-xs text-slate-500 mb-3">${t.durationDays}N${t.durationNights}Đ · Từ ${t.departureCity || 'TP.HCM'} · ${t.rating || 4.9}/5 (${t.reviewsCount || 96})</div>
        <div class="flex items-baseline justify-between">
          <span class="text-lg font-extrabold text-[#0066E6]">${fmtVND(t.basePrice)}</span>
          <span class="text-xs text-slate-400">/ khách</span>
        </div>
      </div>
    </div>
  `;
}

async function openCustomerTourById(id) {
  const res = await fetch(`/api/tours/${id}`);
  const data = await res.json();
  if (data.data) navigateCustomer('detail', data.data);
}

function selectCustomerDeparture(depId) {
  state.selectedDeparture = state.selectedTour.departures.find(d => d.id === depId);
  renderCustomerScreen();
}

function adjustGuests(type, delta) {
  if (type === 'adults') {
    state.bookingDraft.adults = Math.max(1, state.bookingDraft.adults + delta);
  } else {
    state.bookingDraft.children = Math.max(0, state.bookingDraft.children + delta);
  }
  renderCustomerScreen();
}

function handleHomeSearch() {
  state.filters.search = document.getElementById('home-search-input').value.trim();
  navigateCustomer('catalog');
}

function selectCategory(cat) {
  state.filters.category = state.filters.category === cat ? 'Tất cả' : cat;
  navigateCustomer('catalog');
}

function toggleCatalogSort() {
  state.filters.sort = state.filters.sort === 'price_asc' ? 'price_desc' : state.filters.sort === 'price_desc' ? 'popular' : 'price_asc';
  renderCustomerScreen();
}

function resetFilters() {
  state.filters = { departureCity: 'TP. Hồ Chí Minh', destination: 'Tất cả', category: 'Tất cả', budgetMax: 5000000, durationRange: '', onlyAvailable: true, sort: 'popular', search: '' };
  renderCustomerScreen();
}

async function submitCustomerHoldBooking() {
  if (!state.authToken) {
    state.loginNotice = 'Vui lòng đăng nhập tài khoản khách hàng trước khi giữ chỗ và đặt cọc.';
    state.pendingReturnScreen = 'booking_info';
    navigateCustomer('account');
    return;
  }

  state.bookingDraft.contactName = document.getElementById('bk-name').value;
  state.bookingDraft.contactPhone = document.getElementById('bk-phone').value;
  state.bookingDraft.contactEmail = document.getElementById('bk-email').value;
  state.bookingDraft.notes = document.getElementById('bk-notes').value;

  const res = await apiFetch('/api/bookings/hold', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      departure_id: state.selectedDeparture.id,
      adults_count: state.bookingDraft.adults,
      children_count: state.bookingDraft.children,
      contact: {
        full_name: state.bookingDraft.contactName,
        phone: state.bookingDraft.contactPhone,
        email: state.bookingDraft.contactEmail,
        notes: state.bookingDraft.notes
      }
    })
  });
  const data = await res.json();
  if (data.status === 'success') {
    state.activeHold = data.data;
    navigateCustomer('payment');
  } else {
    alert(data.message || 'Không thể giữ chỗ');
  }
}

async function completeCustomerDeposit() {
  const h = state.activeHold;
  const res = await fetch('/api/payments/webhook', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-signature': 'demo_signature' },
    body: JSON.stringify({
      orderId: h.booking_code,
      transactionId: `TXN-${Date.now()}`,
      amount: h.pricing.deposit_required,
      status: 'PAID'
    })
  });
  const data = await res.json();
  if (data.status === 'success') {
    if (state.holdTimerInterval) clearInterval(state.holdTimerInterval);
    navigateCustomer('success');
  }
}

async function payRemainingBalance(bookingCode, remainingAmount) {
  if (!confirm(`Thanh toán phần còn lại ${fmtVND(remainingAmount)} cho đơn ${bookingCode}?`)) return;
  const res = await fetch('/api/payments/webhook', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-signature': 'demo_signature' },
    body: JSON.stringify({
      orderId: bookingCode,
      transactionId: `TXN-REM-${Date.now()}`,
      amount: remainingAmount,
      paymentType: 'REMAINING',
      status: 'PAID'
    })
  });
  const data = await res.json();
  if (data.status === 'success') {
    alert(`Đã hoàn tất thanh toán 100% đơn ${bookingCode}! Trạng thái: PAID_FULL.`);
    renderCustomerScreen();
  }
}

async function cancelCustomerBooking(id) {
  if (!confirm('Xác nhận huỷ đơn đặt tour này? Hệ thống sẽ tính tiền hoàn theo chính sách BR-03.')) return;
  const res = await apiFetch(`/api/bookings/${id}/cancel`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reason: 'CUSTOMER_CANCEL' })
  });
  const data = await res.json();
  if (data.status === 'success') {
    alert(`Đã huỷ đơn!\nHoàn lại: ${fmtVND(data.data.refund.refundAmount)} (${data.data.refund.refundPercentage}%)\n${data.data.refund.reason}`);
    renderCustomerScreen();
  }
}

function toggleCustomStyle(st) {
  if (state.customStyles.includes(st)) state.customStyles = state.customStyles.filter(x => x !== st);
  else state.customStyles.push(st);
  renderCustomerScreen();
}

async function submitCustomTourRequest() {
  if (!state.authToken) {
    state.loginNotice = 'Vui lòng đăng nhập tài khoản khách hàng để gửi yêu cầu tour riêng.';
    state.pendingReturnScreen = 'custom';
    navigateCustomer('account');
    return;
  }

  const res = await apiFetch('/api/custom-tours', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      destination: document.getElementById('ct-dest').value,
      estimatedDate: document.getElementById('ct-date').value,
      guestsCount: document.getElementById('ct-guests').value,
      budget: document.getElementById('ct-budget').value,
      styles: state.customStyles,
      contactPhone: document.getElementById('ct-phone').value,
      requirements: document.getElementById('ct-notes').value
    })
  });
  const data = await res.json();
  if (data.status === 'success') {
    alert(data.message);
    navigateCustomer('home');
  } else {
    alert(data.message);
  }
}

async function openBlogDetail(id) {
  const res = await fetch(`/api/blogs/${id}`);
  const data = await res.json();
  if (data.data) navigateCustomer('blog_detail', data.data);
}

async function handleCustomerLogin() {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: document.getElementById('login-email').value,
      password: document.getElementById('login-pass').value,
      expectedPortal: 'customer'
    })
  });
  const data = await res.json();
  if (data.status === 'success') {
    state.user = data.data.user;
    state.authToken = data.data.token;
    state.loginNotice = '';
    localStorage.setItem('may_customer_token', state.authToken);
    localStorage.setItem('may_customer_user', JSON.stringify(state.user));
    state.bookingDraft.contactName = state.user.fullName;
    state.bookingDraft.contactEmail = state.user.email;
    state.bookingDraft.contactPhone = state.user.phone || state.bookingDraft.contactPhone;
    const nextScreen = state.pendingReturnScreen || 'home';
    state.pendingReturnScreen = null;
    navigateCustomer(nextScreen);
  } else {
    alert(data.message);
  }
}

function logoutCustomer() {
  state.user = null;
  state.authToken = null;
  localStorage.removeItem('may_customer_token');
  localStorage.removeItem('may_customer_user');
  renderCustomerScreen();
}

async function handleCustomerRegister() {
  const res = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: document.getElementById('reg-name').value,
      email: document.getElementById('reg-email').value,
      phone: document.getElementById('reg-phone').value,
      password: document.getElementById('reg-pass').value
    })
  });
  const data = await res.json();
  if (data.status === 'success') {
    state.user = data.data.user;
    state.authToken = data.data.token;
    state.loginNotice = '';
    localStorage.setItem('may_customer_token', state.authToken);
    localStorage.setItem('may_customer_user', JSON.stringify(state.user));
    alert('Tạo tài khoản thành công!');
    const nextScreen = state.pendingReturnScreen || 'home';
    state.pendingReturnScreen = null;
    navigateCustomer(nextScreen);
  } else {
    alert(data.message);
  }
}

function startCountdownTimer(expiresIso, elementId) {
  if (state.holdTimerInterval) clearInterval(state.holdTimerInterval);
  const expMs = new Date(expiresIso).getTime();
  const tick = () => {
    const el = document.getElementById(elementId);
    if (!el) return clearInterval(state.holdTimerInterval);
    const diff = Math.max(0, Math.floor((expMs - Date.now()) / 1000));
    el.innerText = `${String(Math.floor(diff / 60)).padStart(2, '0')}:${String(diff % 60).padStart(2, '0')}`;
  };
  tick();
  state.holdTimerInterval = setInterval(tick, 1000);
}

// =========================================================================
// FLOATING MÂY AI SHEET (Page 21)
// =========================================================================
function openFloatingMayAI() {
  document.getElementById('floating-mayai-overlay').classList.remove('hidden');
  const box = document.getElementById('floating-chat-messages');
  if (box.innerHTML.trim() === '') {
    box.innerHTML = `
      <div class="text-[11px] text-center text-slate-400 uppercase my-1">HÔM NAY</div>
      <div class="bg-white p-3.5 rounded-2xl border border-slate-200 text-slate-800 max-w-[85%] leading-relaxed">
        Chào bạn! Bạn muốn đi đâu? Mây có thể gợi ý tour theo ngân sách và kiểm tra lịch còn chỗ cho bạn.
      </div>
    `;
  }
}

function closeFloatingMayAI() {
  document.getElementById('floating-mayai-overlay').classList.add('hidden');
}

async function sendFloatingChat() {
  const input = document.getElementById('floating-chat-input');
  const text = input.value.trim();
  if (!text) return;
  input.value = '';
  const box = document.getElementById('floating-chat-messages');
  box.innerHTML += `<div class="flex justify-end"><div class="bg-slate-200 text-slate-900 p-3 rounded-2xl rounded-tr-none max-w-[85%]">${text}</div></div>`;
  box.scrollTop = box.scrollHeight;

  const res = await fetch('/api/chatbot/message', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: text, session_id: 'floating' })
  });
  const data = await res.json();
  const d = data.data || {};
  let cardsHtml = (d.suggested_tours || []).map(t => `
    <div class="may-card overflow-hidden mt-2">
      <img src="${t.featuredImage}" class="w-full h-28 object-cover">
      <div class="p-3">
        <div class="font-bold text-sm text-slate-900">${t.name}</div>
        <div class="text-xs text-slate-500 mb-2">${fmtDate(t.nextDepartureDate)} · Còn ${t.totalAvailableSeats} chỗ · ${fmtVND(t.basePrice)}/khách</div>
        <button onclick="closeFloatingMayAI(); openCustomerTourById('${t.id}')" class="w-full py-2 rounded-xl bg-slate-200 hover:bg-slate-900 hover:text-white text-xs font-semibold transition">Xem chi tiết &amp; chọn lịch</button>
      </div>
    </div>
  `).join('');

  box.innerHTML += `<div class="bg-white p-3.5 rounded-2xl border border-slate-200 text-slate-800 max-w-[90%]">${d.reply}${cardsHtml}</div>`;
  box.scrollTop = box.scrollHeight;
}

// =========================================================================
// MODE 2: MÂY AI FULL FLOW (Pages 1 - 8)
// =========================================================================
async function resetMayAISession() {
  await fetch('/api/chatbot/message', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ session_id: state.mayAI.sessionId, reset: true })
  });
  state.mayAI = {
    sessionId: 'mayai-' + Date.now(),
    step: 'chat',
    messages: [],
    tripPlan: null,
    lastTours: [],
    selectedTour: null,
    selectedDeparture: null,
    adults: 4,
    children: 0,
    activeHold: null,
    timerInterval: null
  };
  renderMayAIScreen();
}

function renderMayAIScreen() {
  const root = document.getElementById('mayai-screen-root');
  const footer = document.getElementById('mayai-input-footer');
  const ai = state.mayAI;

  footer.classList.toggle('hidden', ai.step !== 'chat');

  if (ai.step === 'chat') {
    // Page 1: Welcome Empty State
    if (ai.messages.length === 0) {
      root.innerHTML = `
        <div class="text-[11px] font-bold tracking-wider text-slate-400 uppercase mb-2">KHÁM PHÁ VIỆT NAM CÙNG MÂY</div>
        <h1 class="text-3xl font-extrabold text-slate-900 leading-tight mb-4">Chuyến đi hay,<br>bắt đầu từ một câu hỏi.</h1>
        <div class="rounded-2xl overflow-hidden h-44 mb-2">
          <img src="https://images.unsplash.com/photo-1544644181-1484b3fdfc62?w=900" class="w-full h-full object-cover">
        </div>
        <div class="text-xs text-slate-400 mb-5 flex items-center gap-1.5"><i class="fa-solid fa-location-dot"></i> Đà Lạt · Một khoảng trời bình yên</div>

        <h3 class="font-bold text-base text-slate-900 mb-3">Bạn muốn đi đâu tiếp theo?</h3>
        <div class="space-y-2.5 mb-3">
          ${[
            ['fa-mountain', 'Đà Lạt 3N2Đ, dưới 4 triệu/người'],
            ['fa-umbrella-beach', 'Đi biển cuối tuần cho 2 người'],
            ['fa-compass', 'Tìm tour phù hợp với tôi']
          ].map(([icon, txt]) => `
            <button onclick="sendMayAIMessage('${txt}')" class="may-card w-full p-3.5 flex items-center justify-between text-left hover:border-slate-300 transition">
              <span class="flex items-center gap-3 text-sm font-medium text-slate-800">
                <i class="fa-solid ${icon} text-slate-400 w-4"></i> ${txt}
              </span>
              <i class="fa-solid fa-chevron-right text-xs text-slate-400"></i>
            </button>
          `).join('')}
        </div>
        <p class="text-xs text-slate-400">Gợi ý theo ngân sách, lịch đi và chỗ còn trống.</p>
      `;
      return;
    }

    // Pages 2, 3, 8: Active Conversation
    root.innerHTML = `
      <div class="text-[11px] font-semibold text-slate-400 uppercase mb-3 flex items-center gap-1.5">
        <i class="fa-regular fa-comment"></i> CHUYẾN ĐI MỚI / ${new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
      </div>
      <div class="space-y-3.5">
        ${ai.messages.map(m => renderMayAIMessageBubble(m)).join('')}
      </div>
    `;
    root.scrollTop = root.scrollHeight;
  }

  // Page 4: In-Chat Tour Detail
  else if (ai.step === 'detail') {
    const t = ai.selectedTour;
    const d = ai.selectedDeparture || t.departures[0];
    ai.selectedDeparture = d;
    root.innerHTML = `
      <button onclick="state.mayAI.step='chat'; renderMayAIScreen()" class="text-xs font-semibold text-slate-500 mb-3 inline-block">‹ Quay lại gợi ý của Mây</button>
      <div class="rounded-2xl overflow-hidden h-44 mb-3"><img src="${t.featuredImage}" class="w-full h-full object-cover"></div>
      <h2 class="text-2xl font-extrabold text-slate-900 mb-1">${t.name}</h2>
      <p class="text-xs text-slate-500 mb-3">${t.durationDays} ngày ${t.durationNights} đêm · Khởi hành từ ${t.departureCity || 'TP.HCM'}</p>
      <div class="text-2xl font-extrabold text-slate-900 mb-3">${fmtVND(d.adultPrice)} <span class="text-xs font-normal text-slate-500">/ người lớn · Đã gồm thuế</span></div>

      <div class="may-card p-3 text-xs text-slate-700 mb-4"><i class="fa-solid fa-check text-slate-400 mr-1.5"></i> ${(t.included || []).join(' · ')}</div>

      <h3 class="font-bold text-sm text-slate-900 mb-2">Chọn ngày khởi hành</h3>
      <div class="space-y-2 mb-4">
        ${t.departures.map(dep => `
          <div onclick="state.mayAI.selectedDeparture=state.mayAI.selectedTour.departures.find(x=>x.id==='${dep.id}'); renderMayAIScreen()" class="may-card p-3 flex justify-between items-center cursor-pointer ${d.id === dep.id ? 'border-slate-900 ring-1 ring-slate-900' : ''}">
            <div>
              <div class="font-bold text-sm text-slate-900">${fmtDate(dep.departureDate)}</div>
              <div class="text-xs text-slate-500">${fmtRange(dep.departureDate, dep.returnDate)} · ${t.durationDays}N${t.durationNights}Đ</div>
            </div>
            <span class="text-xs font-bold text-slate-800">Còn ${dep.availableSeats} chỗ</span>
          </div>
        `).join('')}
      </div>

      <div class="flex justify-between items-center text-sm font-semibold text-slate-800 py-2 border-t border-slate-100 mb-3">
        <span><i class="fa-solid fa-user-group text-slate-400 mr-1.5"></i> ${ai.adults} người lớn · ${ai.children} trẻ em</span>
        <button onclick="const n=prompt('Nhập số người lớn:', ${ai.adults}); if(n){state.mayAI.adults=Math.max(1,parseInt(n)); renderMayAIScreen();}" class="text-xs text-[#0066E6]">Sửa</button>
      </div>

      <h4 class="font-bold text-sm text-slate-900 mb-2">Lịch trình nổi bật</h4>
      <div class="space-y-1 text-xs text-slate-600 mb-5">
        ${(t.itinerary || []).map(i => `<div><strong>Ngày ${i.day}</strong> · ${i.title}</div>`).join('')}
      </div>

      <button onclick="state.mayAI.step='confirm'; renderMayAIScreen()" class="may-btn-dark w-full py-3.5 text-sm">Tiếp tục với lịch này</button>
      <p class="text-[11px] text-slate-400 text-center mt-1.5">Chưa giữ chỗ · Bạn sẽ xác nhận ở bước tiếp theo</p>
    `;
  }

  // Page 5: Hold Confirmation ("Mình giữ chỗ nhé?")
  else if (ai.step === 'confirm') {
    const t = ai.selectedTour;
    const d = ai.selectedDeparture;
    const total = (ai.adults * d.adultPrice) + (ai.children * (d.childPrice || Math.round(d.adultPrice * 0.7)));
    const deposit = Math.round(total * 0.3);

    root.innerHTML = `
      <div class="text-xs text-slate-500 mb-2"><i class="fa-regular fa-user mr-1"></i> Đã đăng nhập · ${state.user ? state.user.fullName : 'Nguyễn Minh Anh'}</div>
      <h1 class="text-2xl font-extrabold text-slate-900 mb-1">Mình giữ chỗ nhé?</h1>
      <p class="text-xs text-slate-500 mb-4">Bạn kiểm tra lại trước khi Mây giữ ${ai.adults + ai.children} chỗ và chuyển sang thanh toán cọc.</p>

      <div class="may-card p-4 text-xs space-y-2 mb-3">
        <div class="flex items-center gap-3 pb-3 border-b border-slate-100">
          <img src="${t.featuredImage}" class="w-12 h-12 rounded-xl object-cover">
          <div>
            <div class="font-bold text-sm text-slate-900">${t.name}</div>
            <div class="text-slate-500">${t.durationDays} ngày ${t.durationNights} đêm · Từ ${t.departureCity || 'TP.HCM'}</div>
          </div>
        </div>
        <div class="flex justify-between"><span class="text-slate-500">Khởi hành</span><strong>${fmtDate(d.departureDate)}</strong></div>
        <div class="flex justify-between"><span class="text-slate-500">Số khách</span><strong>${ai.adults} người lớn · ${ai.children} trẻ em</strong></div>
        <div class="flex justify-between"><span class="text-slate-500">Giá mỗi người lớn</span><strong>${fmtVND(d.adultPrice)}</strong></div>
        <div class="flex justify-between pt-2 border-t border-slate-100"><span class="font-semibold">Tổng tiền tour</span><strong>${fmtVND(total)}</strong></div>
        <div class="flex justify-between font-bold text-sm text-slate-900"><span>Đặt cọc 30%</span><span>${fmtVND(deposit)}</span></div>
      </div>

      <div class="may-card p-3.5 text-xs mb-3">
        <div class="font-bold text-slate-900 mb-1">Thông tin liên hệ</div>
        <div class="text-slate-700">${state.bookingDraft.contactName} · ${state.bookingDraft.contactPhone}</div>
        <div class="text-slate-400">${state.bookingDraft.contactEmail}</div>
      </div>

      <div class="rounded-xl bg-slate-200/80 p-3 text-xs text-slate-700 mb-4 flex items-start gap-2">
        <i class="fa-regular fa-clock mt-0.5"></i>
        <span>Chỗ được giữ trong 15 phút sau khi xác nhận. Hết hạn chưa cọc, chỗ sẽ tự nhả.</span>
      </div>

      <label class="flex items-start gap-2 text-xs text-slate-600 mb-4">
        <input type="checkbox" checked class="mt-0.5 accent-slate-900">
        <span>Tôi đồng ý điều khoản đặt tour và chính sách huỷ / hoàn tiền.</span>
      </label>

      <button onclick="confirmMayAIHold()" class="may-btn-dark w-full py-3.5 text-sm">Xác nhận giữ ${ai.adults + ai.children} chỗ</button>
      <p class="text-[11px] text-slate-400 text-center mt-1.5">Chưa thu tiền ở bước này</p>
    `;
  }

  // Page 6: Deposit Payment
  else if (ai.step === 'payment') {
    const h = ai.activeHold;
    const t = ai.selectedTour;
    const d = ai.selectedDeparture;
    root.innerHTML = `
      <div class="rounded-xl bg-slate-200/80 p-3 mb-4 flex items-center justify-between">
        <div>
          <div class="font-bold text-xs text-slate-900">Đang giữ ${ai.adults + ai.children} chỗ cho bạn</div>
          <div class="text-[11px] text-slate-600">Hoàn tất cọc trước khi hết giờ</div>
        </div>
        <span id="mayai-hold-timer" class="text-xl font-extrabold font-mono text-slate-900">15:00</span>
      </div>

      <h1 class="text-2xl font-extrabold text-slate-900 mb-0.5">Thanh toán đặt cọc</h1>
      <p class="text-xs text-slate-500 mb-4">Mã đặt chỗ: <strong>${h.booking_code}</strong></p>

      <div class="may-card p-4 text-xs space-y-2 mb-4">
        <div class="flex items-center gap-3 pb-2 border-b border-slate-100">
          <img src="${t.featuredImage}" class="w-12 h-12 rounded-xl object-cover">
          <div><div class="font-bold text-sm text-slate-900">${t.name}</div><div class="text-slate-500">${t.durationDays} ngày ${t.durationNights} đêm</div></div>
        </div>
        <div class="flex justify-between"><span class="text-slate-500">Ngày đi · Số khách</span><strong>${fmtDate(d.departureDate)} · ${ai.adults} người lớn</strong></div>
        <div class="flex justify-between"><span class="text-slate-500">Tổng tiền</span><strong>${fmtVND(h.pricing.total_amount)}</strong></div>
        <div class="flex justify-between font-bold text-sm text-slate-900"><span>Đặt cọc 30%</span><span>${fmtVND(h.pricing.deposit_required)}</span></div>
      </div>

      <h3 class="font-bold text-sm text-slate-900 mb-2">Chọn cổng thanh toán</h3>
      <div class="space-y-2 mb-4">
        <div onclick="state.paymentGateway='VNPAY'; renderMayAIScreen()" class="may-card p-3 flex justify-between items-center cursor-pointer ${state.paymentGateway === 'VNPAY' ? 'border-slate-900 ring-1 ring-slate-900' : ''}">
          <div><div class="font-bold text-sm">VNPay</div><div class="text-xs text-slate-500">Thẻ ATM / ứng dụng ngân hàng</div></div>
          <span class="w-4 h-4 rounded-full border-2 ${state.paymentGateway === 'VNPAY' ? 'border-slate-900 bg-slate-900' : 'border-slate-300'}"></span>
        </div>
        <div onclick="state.paymentGateway='MOMO'; renderMayAIScreen()" class="may-card p-3 flex justify-between items-center cursor-pointer ${state.paymentGateway === 'MOMO' ? 'border-slate-900 ring-1 ring-slate-900' : ''}">
          <div><div class="font-bold text-sm">MoMo</div><div class="text-xs text-slate-500">Ví điện tử</div></div>
          <span class="w-4 h-4 rounded-full border-2 ${state.paymentGateway === 'MOMO' ? 'border-slate-900 bg-slate-900' : 'border-slate-300'}"></span>
        </div>
      </div>

      <button onclick="completeMayAIDeposit()" class="may-btn-dark w-full py-3.5 text-sm">Thanh toán cọc · ${fmtVND(h.pricing.deposit_required)}</button>
      <p class="text-[11px] text-slate-400 text-center mt-1.5">Thanh toán bảo mật qua cổng · Không lưu thẻ.</p>
    `;
    startCountdownTimer(h.hold_expires_at, 'mayai-hold-timer');
  }

  // Page 7: Deposit Success
  else if (ai.step === 'success') {
    const h = ai.activeHold;
    const t = ai.selectedTour;
    const d = ai.selectedDeparture;
    root.innerHTML = `
      <div class="text-center pt-4">
        <div class="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-xl mx-auto mb-3"><i class="fa-solid fa-check"></i></div>
        <h1 class="text-2xl font-extrabold text-slate-900 mb-1">Đặt cọc thành công!</h1>
        <p class="text-xs text-slate-500 mb-5">${t.destination} đang chờ bạn. Mây đã xác nhận ${ai.adults + ai.children} chỗ cho nhóm mình.</p>

        <div class="may-card p-4 text-left text-xs space-y-2 mb-4">
          <div class="flex justify-between items-center pb-2 border-b border-slate-100">
            <strong class="font-mono text-sm">${h.booking_code}</strong>
            <span class="bg-emerald-50 text-emerald-700 font-bold px-2.5 py-1 rounded-lg">Đã cọc 30%</span>
          </div>
          <div class="font-bold text-sm text-slate-900">${t.name}</div>
          <div class="flex justify-between"><span class="text-slate-500">Ngày đi – về</span><strong>${fmtRange(d.departureDate, d.returnDate)}</strong></div>
          <div class="flex justify-between"><span class="text-slate-500">Đã thanh toán</span><strong>${fmtVND(h.pricing.deposit_required)}</strong></div>
        </div>

        <div class="may-card p-4 text-left bg-slate-50 mb-5">
          <div class="text-[11px] font-bold text-slate-400 uppercase mb-1">CÒN LẠI CẦN THANH TOÁN</div>
          <div class="text-xl font-extrabold text-slate-900 mb-1">${fmtVND(h.pricing.remaining_amount)}</div>
          <p class="text-xs text-slate-500">Hạn thanh toán: ${fmtDate(d.bookingDeadline)}. Mây sẽ gửi email nhắc bạn trước hạn.</p>
        </div>

        <button onclick="switchAppMode('customer'); navigateCustomer('orders')" class="may-btn-dark w-full py-3.5 text-sm mb-2">Xem đơn của tôi</button>
        <button onclick="resetMayAISession()" class="text-xs font-semibold text-slate-500 py-2">Về cuộc trò chuyện với Mây</button>
      </div>
    `;
  }
}

function renderMayAIMessageBubble(m) {
  if (m.role === 'user') {
    return `<div class="flex justify-end"><div class="bg-slate-300/80 text-slate-900 text-sm p-3.5 rounded-2xl rounded-tr-none max-w-[85%]">${m.text}</div></div>`;
  }

  let html = '';
  // Trip Plan Card (Page 2)
  if (m.tripPlan && !m.tours?.length && !m.noMatch) {
    html += `
      <div class="may-card p-4 text-xs space-y-1.5 my-2">
        <div class="text-[10px] font-bold tracking-wider text-slate-400 uppercase mb-1">CHUYẾN ĐI BẠN ĐANG LÊN KẾ HOẠCH</div>
        <div class="flex justify-between"><span class="text-slate-500">Điểm đến</span><strong>${m.tripPlan.destination || '—'}</strong></div>
        <div class="flex justify-between"><span class="text-slate-500">Thời gian</span><strong>${m.tripPlan.month || 'Linh hoạt'} · ${m.tripPlan.durationDays || 3}N${(m.tripPlan.durationDays || 3) - 1}Đ</strong></div>
        <div class="flex justify-between"><span class="text-slate-500">Ngân sách</span><strong>Tối đa ${fmtVND(m.tripPlan.budgetMax)}/người</strong></div>
      </div>
    `;
  }

  // No Match Card (Page 8)
  if (m.noMatch) {
    html += `
      <div class="may-card p-5 text-center my-2">
        <div class="w-10 h-10 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-2"><i class="fa-solid fa-magnifying-glass"></i></div>
        <h3 class="font-bold text-lg text-slate-900 mb-1">Chưa có tour phù hợp</h3>
        <p class="text-xs text-slate-500 mb-3">Mây chưa tìm được tour đúng ngày và trong ngân sách bạn chọn. Mình thử điều chỉnh một chút nhé.</p>
        <div class="bg-slate-50 rounded-xl p-3 text-xs text-slate-700 mb-2">
          <strong>${m.tripPlan?.destination || 'Đà Lạt'} · ${m.tripPlan?.durationDays || 3}N2Đ</strong><br>
          ${m.tripPlan?.adults || 4} người lớn · Dưới ${fmtVND(m.tripPlan?.budgetMax)}/người
        </div>
      </div>
    `;
  }

  // Matching Tours (Page 3)
  if (m.tours && m.tours.length > 0) {
    html += `<div class="font-bold text-base text-slate-900 mt-1 mb-2">${m.text}</div>`;
    html += m.tours.map(t => `
      <div class="may-card overflow-hidden mb-3">
        <img src="${t.featuredImage}" class="w-full h-36 object-cover">
        <div class="p-4">
          <div class="font-bold text-base text-slate-900 mb-1">${t.name}</div>
          <div class="text-xs text-slate-500 mb-1">${t.underBudget > 0 ? 'Dưới ngân sách ' + fmtVND(t.underBudget) : 'Phù hợp ngân sách'} · Nhịp đi thư thả</div>
          <div class="text-xs text-slate-600 mb-3"><i class="fa-regular fa-calendar mr-1"></i> ${fmtDate(t.nextDepartureDate)} · Còn ${t.totalAvailableSeats} chỗ</div>
          <div class="flex items-center justify-between pt-2 border-t border-slate-100">
            <span class="text-base font-extrabold text-slate-900">${fmtVND(t.basePrice)} <span class="text-xs font-normal text-slate-500">/ người</span></span>
            <button onclick="openMayAITourDetail('${t.id}')" class="text-xs font-bold text-slate-800 hover:text-[#0066E6]">Xem tour →</button>
          </div>
        </div>
      </div>
    `).join('');
  } else if (!m.noMatch) {
    html = `<div class="may-card p-3.5 text-sm text-slate-800 max-w-[90%]">${m.text}</div>` + html;
  }

  // Quick Replies
  if (m.quickReplies && m.quickReplies.length > 0) {
    html += `
      <div class="flex flex-wrap gap-2 mt-2">
        ${m.quickReplies.map(qr => `
          <button onclick="handleMayAIQuickReply('${qr}')" class="may-chip text-xs">${qr}</button>
        `).join('')}
      </div>
    `;
  }

  return html;
}

async function sendMayAIMessage(overrideText = null) {
  const input = document.getElementById('mayai-input');
  const text = (overrideText || input.value).trim();
  if (!text) return;
  if (!overrideText) input.value = '';

  state.mayAI.messages.push({ role: 'user', text });
  renderMayAIScreen();

  const res = await fetch('/api/chatbot/message', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: text, session_id: state.mayAI.sessionId })
  });
  const data = await res.json();
  const d = data.data || {};
  if (d.trip_plan) {
    state.mayAI.tripPlan = d.trip_plan;
    if (d.trip_plan.adults) state.mayAI.adults = d.trip_plan.adults;
    if (d.trip_plan.children !== undefined) state.mayAI.children = d.trip_plan.children;
  }
  if (d.suggested_tours?.length) state.mayAI.lastTours = d.suggested_tours;

  state.mayAI.messages.push({
    role: 'bot',
    text: d.reply,
    tripPlan: d.trip_plan,
    tours: d.suggested_tours || [],
    quickReplies: d.quick_replies || [],
    noMatch: d.no_match
  });
  renderMayAIScreen();
}

function handleMayAIQuickReply(qr) {
  if (qr === 'Yêu cầu thiết kế tour riêng') {
    switchAppMode('customer');
    navigateCustomer('custom');
  } else if (qr === 'Nới ngân sách') {
    sendMayAIMessage('Ngân sách tối đa 5 triệu/người nhé');
  } else if (qr === 'Đổi ngày đi') {
    sendMayAIMessage('Đổi sang tháng 12, 4 người lớn, 4 triệu/người');
  } else {
    sendMayAIMessage(qr);
  }
}

async function openMayAITourDetail(tourId) {
  const res = await fetch(`/api/tours/${tourId}`);
  const data = await res.json();
  state.mayAI.selectedTour = data.data;
  state.mayAI.selectedDeparture = data.data.departures[0];
  state.mayAI.step = 'detail';
  renderMayAIScreen();
}

async function confirmMayAIHold() {
  if (!state.authToken) {
    alert('Vui lòng đăng nhập tài khoản khách hàng trước khi giữ chỗ.');
    state.loginNotice = 'Vui lòng đăng nhập tài khoản khách hàng để Mây AI giữ chỗ cho bạn.';
    switchAppMode('customer');
    navigateCustomer('account');
    return;
  }
  const ai = state.mayAI;
  const res = await apiFetch('/api/bookings/hold', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      departure_id: ai.selectedDeparture.id,
      adults_count: ai.adults,
      children_count: ai.children,
      contact: {
        full_name: state.bookingDraft.contactName,
        phone: state.bookingDraft.contactPhone,
        email: state.bookingDraft.contactEmail
      }
    })
  });
  const data = await res.json();
  if (data.status === 'success') {
    ai.activeHold = data.data;
    ai.step = 'payment';
    renderMayAIScreen();
  } else {
    alert(data.message);
  }
}

async function completeMayAIDeposit() {
  const ai = state.mayAI;
  const res = await fetch('/api/payments/webhook', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-signature': 'demo_signature' },
    body: JSON.stringify({
      orderId: ai.activeHold.booking_code,
      transactionId: `TXN-AI-${Date.now()}`,
      amount: ai.activeHold.pricing.deposit_required,
      status: 'PAID'
    })
  });
  const data = await res.json();
  if (data.status === 'success') {
    if (state.holdTimerInterval) clearInterval(state.holdTimerInterval);
    ai.step = 'success';
    renderMayAIScreen();
  }
}

// =========================================================================
// MODE 3: OPERATOR WORKSPACE (Pages 22 - 29)
// =========================================================================
function switchOperatorTab(tab) {
  state.operatorTab = tab;
  const labels = {
    dashboard: 'Dashboard', tours: 'Quản lý tour', departures: 'Lịch khởi hành',
    bookings: 'Quản lý đặt tour', guides: 'HDV & phân công', custom: 'Yêu cầu tour riêng',
    blogs: 'Quản lý blog', reports: 'Báo cáo'
  };
  document.getElementById('op-breadcrumb').innerText = labels[tab] || 'Dashboard';

  Object.keys(labels).forEach(k => {
    const el = document.getElementById(`opnav-${k}`);
    if (el) el.className = k === tab ? 'operator-nav-item active' : 'operator-nav-item';
  });

  loadOperatorSection();
}

function handleOpGlobalSearch(q) {
  state.operatorData.search = q.toLowerCase();
  renderOperatorSection();
}

async function loadOperatorSection() {
  const [dashRes, toursRes, bkRes, gRes, ctRes, blogRes] = await Promise.all([
    apiFetch('/api/reports/dashboard', {}, 'operator').then(r => r.json()),
    apiFetch('/api/tours', {}, 'operator').then(r => r.json()),
    apiFetch('/api/bookings', {}, 'operator').then(r => r.json()),
    apiFetch('/api/guides', {}, 'operator').then(r => r.json()),
    apiFetch('/api/custom-tours', {}, 'operator').then(r => r.json()),
    apiFetch('/api/blogs', {}, 'operator').then(r => r.json())
  ]);

  state.operatorData.dashboard = dashRes.data;
  state.operatorData.tours = toursRes.data?.items || [];
  state.operatorData.bookings = bkRes.data || [];
  state.operatorData.guides = gRes.data || [];
  state.operatorData.customTours = ctRes.data || [];
  state.operatorData.blogs = blogRes.data || [];

  const att = dashRes.data?.attention || {};
  const alertTotal = (att.pending_holds_count || 0) + (att.unassigned_departures_count || 0) + (att.new_custom_tours_count || 0);
  document.getElementById('op-alerts-badge').innerText = `Thông báo (${alertTotal})`;

  renderOperatorSection();
}

function renderOperatorSection() {
  const root = document.getElementById('operator-content-root');
  const tab = state.operatorTab;
  const d = state.operatorData.dashboard || { metrics: {}, attention: {}, upcoming_departures: [], revenue_by_destination: [] };
  const m = d.metrics || {};
  const q = state.operatorData.search || '';

  if (tab === 'dashboard') {
    root.innerHTML = `
      <div class="flex flex-wrap justify-between items-start gap-3 mb-6">
        <div>
          <h1 class="text-2xl font-extrabold text-slate-900">Một ngày mới, nhiều hành trình mới.</h1>
          <p class="text-xs text-slate-500 mt-1">Tổng quan hoạt động · Tháng 12/2026 · Dữ liệu thời gian thực</p>
        </div>
        <button onclick="switchOperatorTab('reports')" class="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-semibold">Xuất tổng quan</button>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div class="may-card p-5"><div class="text-xs text-slate-500">Doanh thu ghi nhận</div><div class="text-2xl font-extrabold text-slate-900 mt-1">${fmtVND(m.total_revenue)}</div><div class="text-[11px] text-emerald-600 font-semibold mt-1">↑ Tỷ lệ lấp đầy ${m.occupancy_rate || '0%'}</div></div>
        <div class="may-card p-5"><div class="text-xs text-slate-500">Đặt tour</div><div class="text-2xl font-extrabold text-slate-900 mt-1">${m.total_bookings || 0}</div><div class="text-[11px] text-slate-500 mt-1">${m.confirmed_bookings || 0} đơn đã xác nhận</div></div>
        <div class="may-card p-5"><div class="text-xs text-slate-500">Khách sắp khởi hành</div><div class="text-2xl font-extrabold text-slate-900 mt-1">${m.total_guests_upcoming || 0}</div><div class="text-[11px] text-slate-500 mt-1">Trên các lịch đang mở</div></div>
        <div class="may-card p-5"><div class="text-xs text-slate-500">Cần xử lý</div><div class="text-2xl font-extrabold text-slate-900 mt-1">${(d.attention?.pending_holds_count || 0) + (d.attention?.new_custom_tours_count || 0)}</div><div class="text-[11px] text-slate-500 mt-1">${d.attention?.pending_holds_count || 0} chờ cọc · ${d.attention?.new_custom_tours_count || 0} tour riêng</div></div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <div class="may-card p-5 lg:col-span-2">
          <div class="flex justify-between items-center mb-4">
            <h3 class="font-bold text-sm text-slate-900">Doanh thu theo tuần</h3>
            <span class="text-xs text-slate-500">Tháng 12/2026</span>
          </div>
          <div class="flex items-end justify-around h-44 pt-6 border-b border-slate-100">
            ${[['Tuần 1', 82, 'bg-slate-200'], ['Tuần 2', 97, 'bg-slate-200'], ['Tuần 3', 111, 'bg-slate-200'], ['Tuần 4', 138, 'bg-slate-900']].map(([lbl, val, cls]) => `
              <div class="flex flex-col items-center gap-2 w-16">
                <span class="text-xs font-bold text-slate-700">${val}tr</span>
                <div class="w-12 rounded-t-xl ${cls}" style="height: ${Math.round(val * 0.9)}px"></div>
                <span class="text-[11px] text-slate-500">${lbl}</span>
              </div>
            `).join('')}
          </div>
        </div>

        <div class="may-card p-5">
          <h3 class="font-bold text-sm text-slate-900 mb-3">Cần bạn chú ý</h3>
          <div class="space-y-3 text-xs">
            <div onclick="switchOperatorTab('bookings')" class="p-3 rounded-xl bg-slate-50 flex items-center gap-3 cursor-pointer hover:bg-slate-100">
              <span class="font-extrabold text-sm text-slate-800 w-6">${String(d.attention?.pending_holds_count || 0).padStart(2, '0')}</span>
              <div><div class="font-bold text-slate-900">Đơn đang chờ đặt cọc</div><div class="text-slate-500">Kiểm tra hạn giữ chỗ 15p</div></div>
            </div>
            <div onclick="switchOperatorTab('guides')" class="p-3 rounded-xl bg-slate-50 flex items-center gap-3 cursor-pointer hover:bg-slate-100">
              <span class="font-extrabold text-sm text-slate-800 w-6">${String(d.attention?.unassigned_departures_count || 0).padStart(2, '0')}</span>
              <div><div class="font-bold text-slate-900">Lịch chưa phân công HDV</div><div class="text-slate-500">Cần phân công trước ngày đi</div></div>
            </div>
            <div onclick="switchOperatorTab('custom')" class="p-3 rounded-xl bg-slate-50 flex items-center gap-3 cursor-pointer hover:bg-slate-100">
              <span class="font-extrabold text-sm text-slate-800 w-6">${String(d.attention?.new_custom_tours_count || 0).padStart(2, '0')}</span>
              <div><div class="font-bold text-slate-900">Yêu cầu tour riêng mới</div><div class="text-slate-500">Phản hồi trong 24 giờ</div></div>
            </div>
            ${(d.low_booking_alerts || []).slice(0, 2).map(a => `
              <div class="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900">
                <div class="font-bold">${a.tour_name}</div>
                <div class="text-[11px]">${a.warning}</div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>

      <div class="may-card overflow-hidden">
        <div class="p-4 border-b border-slate-100 flex justify-between items-center">
          <h3 class="font-bold text-sm text-slate-900">Chuyến sắp khởi hành</h3>
          <span class="text-xs text-slate-500">${d.upcoming_departures.length} lịch</span>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-left text-xs">
            <thead class="bg-slate-50 text-slate-500"><tr><th class="p-3.5">Mã chuyến</th><th class="p-3.5">Hành trình</th><th class="p-3.5">Khởi hành</th><th class="p-3.5">Số khách</th><th class="p-3.5">Hướng dẫn viên</th><th class="p-3.5 text-right">Thao tác</th></tr></thead>
            <tbody class="divide-y divide-slate-100">
              ${d.upcoming_departures.slice(0, 6).map(dep => `
                <tr class="hover:bg-slate-50">
                  <td class="p-3.5 font-bold">${dep.code}</td>
                  <td class="p-3.5 font-medium">${dep.tourName}</td>
                  <td class="p-3.5 text-slate-500">${fmtDate(dep.departureDate)}</td>
                  <td class="p-3.5">${dep.bookedSeats} / ${dep.maxSeats}</td>
                  <td class="p-3.5 ${dep.guideName ? 'text-slate-800' : 'text-amber-600 font-semibold'}">${dep.guideName || 'Chưa phân công'}</td>
                  <td class="p-3.5 text-right"><button onclick="switchOperatorTab('guides')" class="text-[#0066E6] font-semibold">${dep.guideName ? 'Xem chuyến →' : 'Phân công →'}</button></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  else if (tab === 'tours') {
    const tours = state.operatorData.tours.filter(t => !q || t.name.toLowerCase().includes(q) || (t.code || '').toLowerCase().includes(q));
    root.innerHTML = `
      <div class="flex justify-between items-start mb-6">
        <div><h1 class="text-2xl font-extrabold text-slate-900">Quản lý tour</h1><p class="text-xs text-slate-500 mt-1">Danh mục hành trình, giá bán và trạng thái hiển thị.</p></div>
        <button onclick="openCreateTourModal()" class="may-btn-dark px-4 py-2.5 text-xs">+ Tạo tour mới</button>
      </div>
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div class="may-card p-4"><div class="text-xs text-slate-500">Tổng số tour</div><div class="text-2xl font-extrabold mt-1">${tours.length}</div></div>
        <div class="may-card p-4"><div class="text-xs text-slate-500">Đang mở bán</div><div class="text-2xl font-extrabold mt-1">${tours.filter(t => t.status === 'Đang mở bán').length}</div></div>
        <div class="may-card p-4"><div class="text-xs text-slate-500">Lịch đang mở</div><div class="text-2xl font-extrabold mt-1">${tours.reduce((s, t) => s + (t.departures?.length || 0), 0)}</div></div>
        <div class="may-card p-4"><div class="text-xs text-slate-500">Tổng chỗ trống</div><div class="text-2xl font-extrabold mt-1">${tours.reduce((s, t) => s + (t.totalAvailableSeats || 0), 0)}</div></div>
      </div>
      <div class="may-card overflow-hidden">
        <div class="p-4 border-b border-slate-100 flex justify-between"><strong class="text-sm">Danh sách tour</strong><span class="text-xs text-slate-500">${tours.length} kết quả</span></div>
        <div class="overflow-x-auto"><table class="w-full text-left text-xs">
          <thead class="bg-slate-50 text-slate-500"><tr><th class="p-3.5">Mã tour</th><th class="p-3.5">Tên hành trình</th><th class="p-3.5">Thời lượng</th><th class="p-3.5">Giá từ / khách</th><th class="p-3.5">Lịch mở</th><th class="p-3.5">Trạng thái</th></tr></thead>
          <tbody class="divide-y divide-slate-100">
            ${tours.map(t => `
              <tr>
                <td class="p-3.5 font-bold">${t.code || 'TR'}</td>
                <td class="p-3.5 font-semibold">${t.name}</td>
                <td class="p-3.5">${t.durationDays}N${t.durationNights}Đ</td>
                <td class="p-3.5 font-bold text-[#0066E6]">${fmtVND(t.basePrice)}</td>
                <td class="p-3.5">${t.departures?.length || 0} lịch</td>
                <td class="p-3.5"><span class="bg-slate-100 px-2.5 py-1 rounded-lg font-semibold">${t.status || 'Đang mở bán'}</span></td>
              </tr>
            `).join('')}
          </tbody>
        </table></div>
      </div>
    `;
  }

  else if (tab === 'departures') {
    const deps = d.upcoming_departures || [];
    root.innerHTML = `
      <div class="flex justify-between items-start mb-6">
        <div><h1 class="text-2xl font-extrabold text-slate-900">Quản lý lịch khởi hành</h1><p class="text-xs text-slate-500 mt-1">Kiểm soát số chỗ, hướng dẫn viên và tình trạng từng chuyến.</p></div>
        <button onclick="openCreateDepartureModal()" class="may-btn-dark px-4 py-2.5 text-xs">+ Thêm lịch</button>
      </div>
      <div class="may-card overflow-hidden">
        <div class="p-4 border-b border-slate-100 flex justify-between"><strong class="text-sm">Lịch khởi hành · Dạng danh sách</strong><span class="text-xs text-slate-500">${deps.length} lịch</span></div>
        <div class="overflow-x-auto"><table class="w-full text-left text-xs">
          <thead class="bg-slate-50 text-slate-500"><tr><th class="p-3.5">Mã chuyến</th><th class="p-3.5">Hành trình</th><th class="p-3.5">Ngày đi – về</th><th class="p-3.5">Đã đặt / Tổng</th><th class="p-3.5">Hướng dẫn viên</th><th class="p-3.5">Trạng thái</th></tr></thead>
          <tbody class="divide-y divide-slate-100">
            ${deps.map(dep => `
              <tr>
                <td class="p-3.5 font-bold">${dep.code}</td>
                <td class="p-3.5 font-medium">${dep.tourName}</td>
                <td class="p-3.5">${fmtRange(dep.departureDate, dep.returnDate)}</td>
                <td class="p-3.5">${dep.bookedSeats} / ${dep.maxSeats}</td>
                <td class="p-3.5">${dep.guideName || 'Chưa phân công'}</td>
                <td class="p-3.5"><span class="px-2.5 py-1 rounded-lg font-semibold ${dep.guideName ? 'bg-slate-100' : 'bg-amber-100 text-amber-800'}">${dep.status}</span></td>
              </tr>
            `).join('')}
          </tbody>
        </table></div>
      </div>
    `;
  }

  else if (tab === 'bookings') {
    const bks = state.operatorData.bookings.filter(b => !q || b.bookingCode.toLowerCase().includes(q) || b.contactName.toLowerCase().includes(q));
    root.innerHTML = `
      <div class="mb-6"><h1 class="text-2xl font-extrabold text-slate-900">Quản lý đặt tour</h1><p class="text-xs text-slate-500 mt-1">Theo dõi đơn hàng, xác nhận đặt cọc và xử lý huỷ/hoàn tiền BR-03.</p></div>
      <div class="may-card overflow-hidden">
        <div class="p-4 border-b border-slate-100 flex justify-between"><strong class="text-sm">Danh sách đặt tour</strong><span class="text-xs text-slate-500">${bks.length} đơn</span></div>
        <div class="overflow-x-auto"><table class="w-full text-left text-xs">
          <thead class="bg-slate-50 text-slate-500"><tr><th class="p-3.5">Mã đơn / Khách</th><th class="p-3.5">Tour / Ngày đi</th><th class="p-3.5">Khách</th><th class="p-3.5">Tổng tiền</th><th class="p-3.5">Đã cọc</th><th class="p-3.5">Trạng thái</th><th class="p-3.5 text-right">Thao tác</th></tr></thead>
          <tbody class="divide-y divide-slate-100">
            ${bks.map(b => `
              <tr>
                <td class="p-3.5"><strong>${b.bookingCode}</strong> · ${b.contactName}<br><span class="text-slate-400">${b.contactPhone}</span></td>
                <td class="p-3.5">${b.tour?.name || 'Tour'}<br><span class="text-slate-400">${b.departure ? fmtDate(b.departure.departureDate) : ''}</span></td>
                <td class="p-3.5">${b.adultsCount + b.childrenCount}</td>
                <td class="p-3.5 font-semibold">${fmtVND(b.totalAmount)}</td>
                <td class="p-3.5 font-bold text-emerald-700">${fmtVND(b.depositAmount)}</td>
                <td class="p-3.5"><span class="bg-slate-100 px-2.5 py-1 rounded-lg font-semibold">${b.status}</span></td>
                <td class="p-3.5 text-right">
                  ${b.status !== 'CANCELLED' ? `<button onclick="operatorCancelBooking('${b.id}')" class="text-rose-600 font-semibold">Huỷ &amp; hoàn tiền</button>` : '<span class="text-slate-400">Đã huỷ</span>'}
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table></div>
      </div>
    `;
  }

  else if (tab === 'guides') {
    const guides = state.operatorData.guides;
    const deps = d.upcoming_departures || [];
    root.innerHTML = `
      <div class="mb-6"><h1 class="text-2xl font-extrabold text-slate-900">HDV &amp; phân công</h1><p class="text-xs text-slate-500 mt-1">Tra cứu năng lực, kiểm tra lịch trống và phát hiện xung đột lịch trình (AC-07).</p></div>
      <div class="may-card overflow-hidden mb-6">
        <div class="p-4 border-b border-slate-100"><strong class="text-sm">Danh sách hướng dẫn viên</strong></div>
        <div class="overflow-x-auto"><table class="w-full text-left text-xs">
          <thead class="bg-slate-50 text-slate-500"><tr><th class="p-3.5">Họ tên / Mã HDV</th><th class="p-3.5">Chuyên tuyến</th><th class="p-3.5">Ngôn ngữ</th><th class="p-3.5">Chuyến đang phụ trách</th><th class="p-3.5">Trạng thái</th></tr></thead>
          <tbody class="divide-y divide-slate-100">
            ${guides.map(g => `
              <tr>
                <td class="p-3.5 font-semibold">${g.fullName} · ${g.code}</td>
                <td class="p-3.5">${g.routes || 'Tất cả tuyến'}</td>
                <td class="p-3.5">${(g.languages || []).join(' · ')}</td>
                <td class="p-3.5">${g.assignedCount || 0} chuyến</td>
                <td class="p-3.5"><span class="bg-slate-100 px-2.5 py-1 rounded-lg font-semibold">${(g.assignedCount || 0) > 0 ? 'Đã có lịch' : 'Sẵn sàng'}</span></td>
              </tr>
            `).join('')}
          </tbody>
        </table></div>
      </div>

      <div class="may-card p-5">
        <h3 class="font-bold text-sm text-slate-900 mb-1">Phân công nhanh &amp; Kiểm tra trùng lịch</h3>
        <p class="text-xs text-slate-500 mb-4">Hệ thống tự động kiểm tra giao thoa ngày khởi hành – ngày về của HDV.</p>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select id="op-assign-dep" class="may-input text-xs">
            ${deps.map(dep => `<option value="${dep.id}">${dep.code} · ${dep.tourName} (${fmtDate(dep.departureDate)})</option>`).join('')}
          </select>
          <select id="op-assign-guide" class="may-input text-xs">
            ${guides.map(g => `<option value="${g.id}">${g.fullName} (${g.routes})</option>`).join('')}
          </select>
          <button onclick="operatorAssignGuide()" class="may-btn-dark py-2.5 text-xs">Xác nhận phân công</button>
        </div>
      </div>
    `;
  }

  else if (tab === 'custom') {
    const items = state.operatorData.customTours;
    root.innerHTML = `
      <div class="mb-6"><h1 class="text-2xl font-extrabold text-slate-900">Yêu cầu tour riêng</h1><p class="text-xs text-slate-500 mt-1">Từ mong muốn của khách đến hành trình được cá nhân hoá.</p></div>
      <div class="may-card overflow-hidden">
        <div class="p-4 border-b border-slate-100 flex justify-between"><strong class="text-sm">Danh sách yêu cầu</strong><span class="text-xs text-slate-500">${items.length} yêu cầu</span></div>
        <div class="overflow-x-auto"><table class="w-full text-left text-xs">
          <thead class="bg-slate-50 text-slate-500"><tr><th class="p-3.5">Mã / Khách hàng</th><th class="p-3.5">Hành trình mong muốn</th><th class="p-3.5">Ngày dự kiến</th><th class="p-3.5">Quy mô</th><th class="p-3.5">Ngân sách / khách</th><th class="p-3.5">Trạng thái</th><th class="p-3.5 text-right">Thao tác</th></tr></thead>
          <tbody class="divide-y divide-slate-100">
            ${items.map(r => `
              <tr>
                <td class="p-3.5 font-semibold">${r.requestCode} · ${r.contactName}</td>
                <td class="p-3.5">${r.destination}</td>
                <td class="p-3.5">${r.estimatedDate}</td>
                <td class="p-3.5">${r.guestsCount}</td>
                <td class="p-3.5">${r.budget}</td>
                <td class="p-3.5"><span class="bg-slate-100 px-2.5 py-1 rounded-lg font-semibold">${r.status}</span></td>
                <td class="p-3.5 text-right"><button onclick="operatorQuoteCustom('${r.id}')" class="text-[#0066E6] font-semibold">Báo giá →</button></td>
              </tr>
            `).join('')}
          </tbody>
        </table></div>
      </div>
    `;
  }

  else if (tab === 'blogs') {
    const posts = state.operatorData.blogs;
    root.innerHTML = `
      <div class="flex justify-between items-start mb-6">
        <div><h1 class="text-2xl font-extrabold text-slate-900">Quản lý blog</h1><p class="text-xs text-slate-500 mt-1">Chia sẻ cảm hứng và những kinh nghiệm đáng tin cậy.</p></div>
        <button onclick="openCreateBlogModal()" class="may-btn-dark px-4 py-2.5 text-xs">+ Viết bài mới</button>
      </div>
      <div class="may-card overflow-hidden">
        <div class="p-4 border-b border-slate-100 flex justify-between"><strong class="text-sm">Thư viện bài viết</strong><span class="text-xs text-slate-500">${posts.length} bài viết</span></div>
        <div class="overflow-x-auto"><table class="w-full text-left text-xs">
          <thead class="bg-slate-50 text-slate-500"><tr><th class="p-3.5">Tiêu đề</th><th class="p-3.5">Chuyên mục</th><th class="p-3.5">Tác giả</th><th class="p-3.5">Cập nhật</th><th class="p-3.5">Trạng thái</th><th class="p-3.5 text-right">Thao tác</th></tr></thead>
          <tbody class="divide-y divide-slate-100">
            ${posts.map(p => `
              <tr>
                <td class="p-3.5 font-semibold">${p.title}</td>
                <td class="p-3.5">${p.category}</td>
                <td class="p-3.5">${p.authorName}</td>
                <td class="p-3.5">${fmtDate(p.publishedAt)}</td>
                <td class="p-3.5"><span class="bg-slate-100 px-2.5 py-1 rounded-lg font-semibold">${p.status}</span></td>
                <td class="p-3.5 text-right">
                  ${p.status !== 'Xuất bản' ? `<button onclick="operatorPublishBlog('${p.id}')" class="text-[#0066E6] font-semibold">Duyệt &amp; xuất bản →</button>` : '<span class="text-emerald-600 font-semibold">Đang hiển thị</span>'}
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table></div>
      </div>
    `;
  }

  else if (tab === 'reports') {
    const byDest = d.revenue_by_destination || [];
    const maxRev = Math.max(1, ...byDest.map(x => x.revenue));
    root.innerHTML = `
      <div class="mb-6"><h1 class="text-2xl font-extrabold text-slate-900">Báo cáo kinh doanh</h1><p class="text-xs text-slate-500 mt-1">Hiểu hiệu quả vận hành để lên kế hoạch cho hành trình tiếp theo.</p></div>
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div class="may-card p-5"><div class="text-xs text-slate-500">Doanh thu ghi nhận</div><div class="text-2xl font-extrabold mt-1">${fmtVND(m.total_revenue)}</div></div>
        <div class="may-card p-5"><div class="text-xs text-slate-500">Giá trị đơn trung bình</div><div class="text-2xl font-extrabold mt-1">${fmtVND(m.avg_order_value)}</div></div>
        <div class="may-card p-5"><div class="text-xs text-slate-500">Tỷ lệ lấp đầy</div><div class="text-2xl font-extrabold mt-1">${m.occupancy_rate || '0%'}</div></div>
        <div class="may-card p-5"><div class="text-xs text-slate-500">Tỷ lệ huỷ đơn</div><div class="text-2xl font-extrabold mt-1">${m.cancellation_rate || '0%'}</div></div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <div class="may-card p-5">
          <h3 class="font-bold text-sm text-slate-900 mb-4">Doanh thu theo điểm đến</h3>
          <div class="space-y-3">
            ${byDest.map((item, idx) => `
              <div class="flex items-center gap-3 text-xs">
                <span class="w-24 font-medium text-slate-600">${item.destination}</span>
                <div class="flex-1 bg-slate-100 rounded-full h-4 overflow-hidden">
                  <div class="${idx === 0 ? 'bg-slate-900' : 'bg-slate-300'} h-full rounded-full" style="width: ${Math.max(8, Math.round((item.revenue / maxRev) * 100))}%"></div>
                </div>
                <span class="w-24 text-right font-bold">${fmtVND(item.revenue)}</span>
              </div>
            `).join('')}
          </div>
        </div>

        <div class="may-card p-5">
          <h3 class="font-bold text-sm text-slate-900 mb-4">Hiệu quả theo hành trình (Tỷ lệ lấp đầy)</h3>
          <div class="space-y-3">
            ${byDest.map(item => `
              <div class="text-xs">
                <div class="flex justify-between mb-1"><span class="font-medium">${item.destination}</span><strong>${item.occupancyRate}%</strong></div>
                <div class="w-full bg-slate-100 h-2 rounded-full overflow-hidden"><div class="bg-[#0066E6] h-full rounded-full" style="width: ${item.occupancyRate}%"></div></div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>

      <div class="may-card overflow-hidden">
        <div class="p-4 border-b border-slate-100"><strong class="text-sm">Chi tiết kết quả theo điểm đến</strong></div>
        <div class="overflow-x-auto"><table class="w-full text-left text-xs">
          <thead class="bg-slate-50 text-slate-500"><tr><th class="p-3.5">Điểm đến</th><th class="p-3.5">Đơn đặt</th><th class="p-3.5">Số khách</th><th class="p-3.5">Doanh thu</th><th class="p-3.5">Tỷ lệ lấp đầy</th></tr></thead>
          <tbody class="divide-y divide-slate-100">
            ${byDest.map(item => `
              <tr><td class="p-3.5 font-semibold">${item.destination}</td><td class="p-3.5">${item.orders}</td><td class="p-3.5">${item.guests}</td><td class="p-3.5 font-bold">${fmtVND(item.revenue)}</td><td class="p-3.5 font-bold text-[#0066E6]">${item.occupancyRate}%</td></tr>
            `).join('')}
          </tbody>
        </table></div>
      </div>
    `;
  }
}

async function operatorCancelBooking(id) {
  if (!confirm('Xác nhận huỷ đơn này với tư cách Điều hành (Hoàn 100% theo BR-03)?')) return;
  const res = await apiFetch(`/api/bookings/${id}/cancel`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reason: 'OPERATOR_CANCELLED' })
  }, 'operator');
  const data = await res.json();
  if (data.status === 'success') {
    alert(`Đã huỷ đơn! Số tiền hoàn: ${fmtVND(data.data.refund.refundAmount)}`);
    loadOperatorSection();
  }
}

async function operatorAssignGuide() {
  const res = await apiFetch('/api/guides/assign', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      departure_id: document.getElementById('op-assign-dep').value,
      guide_id: document.getElementById('op-assign-guide').value
    })
  }, 'operator');
  const data = await res.json();
  if (data.status === 'success') {
    alert(data.message);
    loadOperatorSection();
  } else {
    alert(`⚠️ CẢNH BÁO TRÙNG LỊCH (AC-07):\n${data.message}`);
  }
}

async function operatorQuoteCustom(id) {
  const price = prompt('Nhập đơn giá báo cho khách (VND/khách):', '3850000');
  if (!price) return;
  const res = await apiFetch(`/api/custom-tours/${id}/quote`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ quotedPrice: Number(price), status: 'Đã gửi báo giá' })
  }, 'operator');
  if ((await res.json()).status === 'success') {
    alert('Đã cập nhật báo giá & gửi tới khách!');
    loadOperatorSection();
  }
}

async function operatorPublishBlog(id) {
  const res = await apiFetch(`/api/blogs/${id}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'Xuất bản' })
  }, 'operator');
  if ((await res.json()).status === 'success') loadOperatorSection();
}

function openCreateTourModal() {
  document.getElementById('op-modal-body').innerHTML = `
    <h3 class="font-bold text-lg text-slate-900 mb-4">Tạo tour mới</h3>
    <div class="space-y-3 text-xs">
      <input id="nt-name" type="text" placeholder="Tên tour (vd: Côn Đảo · Biển xanh)" class="may-input">
      <input id="nt-dest" type="text" placeholder="Điểm đến (vd: Côn Đảo)" class="may-input">
      <div class="grid grid-cols-2 gap-2">
        <input id="nt-days" type="number" value="3" placeholder="Số ngày" class="may-input">
        <input id="nt-price" type="number" value="4990000" placeholder="Giá từ (VND)" class="may-input">
      </div>
      <textarea id="nt-desc" rows="2" placeholder="Mô tả hành trình..." class="may-input"></textarea>
      <button onclick="submitNewTour()" class="may-btn-dark w-full py-3">Lưu tour</button>
    </div>
  `;
  document.getElementById('op-modal-backdrop').classList.remove('hidden');
}

async function submitNewTour() {
  const res = await apiFetch('/api/tours', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: document.getElementById('nt-name').value,
      destination: document.getElementById('nt-dest').value,
      durationDays: document.getElementById('nt-days').value,
      durationNights: Math.max(0, Number(document.getElementById('nt-days').value) - 1),
      basePrice: document.getElementById('nt-price').value,
      description: document.getElementById('nt-desc').value
    })
  }, 'operator');
  if ((await res.json()).status === 'success') {
    closeOpModal();
    loadOperatorSection();
  }
}

function openCreateDepartureModal() {
  document.getElementById('op-modal-body').innerHTML = `
    <h3 class="font-bold text-lg text-slate-900 mb-4">Thêm lịch khởi hành</h3>
    <div class="space-y-3 text-xs">
      <select id="nd-tour" class="may-input">${state.operatorData.tours.map(t => `<option value="${t.id}">${t.name}</option>`).join('')}</select>
      <div class="grid grid-cols-2 gap-2">
        <div><label class="block mb-1 text-slate-500">Ngày đi</label><input id="nd-start" type="date" value="2026-12-28" class="may-input"></div>
        <div><label class="block mb-1 text-slate-500">Ngày về</label><input id="nd-end" type="date" value="2026-12-30" class="may-input"></div>
      </div>
      <div class="grid grid-cols-2 gap-2">
        <input id="nd-price" type="number" value="4290000" placeholder="Giá người lớn" class="may-input">
        <input id="nd-seats" type="number" value="16" placeholder="Số chỗ tối đa" class="may-input">
      </div>
      <button onclick="submitNewDeparture()" class="may-btn-dark w-full py-3">Tạo lịch khởi hành</button>
    </div>
  `;
  document.getElementById('op-modal-backdrop').classList.remove('hidden');
}

async function submitNewDeparture() {
  const res = await apiFetch('/api/departures', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      tourId: document.getElementById('nd-tour').value,
      departureDate: document.getElementById('nd-start').value + 'T08:00:00Z',
      returnDate: document.getElementById('nd-end').value + 'T17:00:00Z',
      adultPrice: document.getElementById('nd-price').value,
      maxSeats: document.getElementById('nd-seats').value
    })
  }, 'operator');
  if ((await res.json()).status === 'success') {
    closeOpModal();
    loadOperatorSection();
  }
}

function openCreateBlogModal() {
  document.getElementById('op-modal-body').innerHTML = `
    <h3 class="font-bold text-lg text-slate-900 mb-4">Viết bài blog mới</h3>
    <div class="space-y-3 text-xs">
      <input id="nb-title" type="text" placeholder="Tiêu đề bài viết" class="may-input">
      <select id="nb-cat" class="may-input"><option>Điểm đến</option><option>Kinh nghiệm</option><option>Ẩm thực</option><option>Lịch trình</option></select>
      <textarea id="nb-sum" rows="3" placeholder="Nội dung tóm tắt..." class="may-input"></textarea>
      <button onclick="submitNewBlog()" class="may-btn-dark w-full py-3">Đăng bài</button>
    </div>
  `;
  document.getElementById('op-modal-backdrop').classList.remove('hidden');
}

async function submitNewBlog() {
  const res = await apiFetch('/api/blogs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: document.getElementById('nb-title').value,
      category: document.getElementById('nb-cat').value,
      summary: document.getElementById('nb-sum').value
    })
  }, 'operator');
  if ((await res.json()).status === 'success') {
    closeOpModal();
    loadOperatorSection();
  }
}

function closeOpModal() {
  document.getElementById('op-modal-backdrop').classList.add('hidden');
}

// =========================================================================
// MODE 4: TOUR GUIDE PORTAL (Pages 30 - 31)
// =========================================================================
async function loadGuidePortal() {
  const guideId = document.getElementById('guide-selector').value || 'guide-01';
  const res = await apiFetch(`/api/guides/schedule?guide_id=${guideId}`, {}, 'guide');
  const data = await res.json();
  state.guideTrips = data.data || [];
  if (!state.selectedGuideTrip || !state.guideTrips.some(t => t.departure_id === state.selectedGuideTrip.departure_id)) {
    state.selectedGuideTrip = state.guideTrips[0] || null;
  } else {
    state.selectedGuideTrip = state.guideTrips.find(t => t.departure_id === state.selectedGuideTrip.departure_id);
  }
  renderGuidePortal();
}

function switchGuideTab(tab) {
  state.guideTab = tab;
  document.getElementById('gnav-schedule').className = tab === 'schedule' ? 'font-semibold text-sky-600' : 'font-medium text-slate-500';
  document.getElementById('gnav-passengers').className = tab === 'passengers' ? 'font-semibold text-sky-600' : 'font-medium text-slate-500';
  renderGuidePortal();
}

function renderGuidePortal() {
  const root = document.getElementById('guide-screen-root');
  const trips = state.guideTrips;
  const totalGuests = trips.reduce((s, t) => s + (t.passengers_count || 0), 0);
  const guideName = document.getElementById('guide-selector').selectedOptions[0]?.text || 'Hải Nam';

  if (state.guideTab === 'schedule') {
    const tripDays = trips.map(t => new Date(t.departure_date).getDate());
    const daysGrid = Array.from({ length: 31 }, (_, i) => i + 1);

    root.innerHTML = `
      <h1 class="text-2xl font-extrabold text-slate-900 mb-1">Lịch của tôi</h1>
      <p class="text-xs text-slate-500 mb-4">Chào ${guideName}, sẵn sàng cho chuyến đi mới!</p>

      <div class="rounded-2xl p-5 text-white mb-4 grid grid-cols-2 gap-4 shadow-md" style="background: linear-gradient(135deg, #0077E6 0%, #005BB5 100%);">
        <div>
          <div class="text-2xl font-extrabold">${String(trips.length).padStart(2, '0')} chuyến</div>
          <div class="text-xs text-sky-100">Tháng 12/2026</div>
        </div>
        <div>
          <div class="text-2xl font-extrabold">${totalGuests} khách</div>
          <div class="text-xs text-sky-100">Bạn sẽ đồng hành</div>
        </div>
      </div>

      <!-- Mini Calendar (Page 30) -->
      <div class="may-card p-4 mb-5">
        <div class="font-bold text-sm text-slate-900 mb-3">Tháng 12 / 2026</div>
        <div class="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-slate-400 mb-2">
          <span>T2</span><span>T3</span><span>T4</span><span>T5</span><span>T6</span><span>T7</span><span>CN</span>
        </div>
        <div class="grid grid-cols-7 gap-1 text-center text-xs">
          <span></span>
          ${daysGrid.map(day => {
            const hasTrip = tripDays.includes(day);
            return `<div class="py-1.5 rounded-lg ${hasTrip ? 'bg-[#EAF2FE] text-[#0066E6] font-extrabold ring-1 ring-sky-300' : 'text-slate-700'}">${day}</div>`;
          }).join('')}
        </div>
      </div>

      <h3 class="font-bold text-base text-slate-900 mb-3">Chuyến sắp tới</h3>
      <div class="space-y-3 mb-6">
        ${trips.length > 0 ? trips.map(t => `
          <div class="may-card p-4">
            <div class="text-[10px] font-bold text-emerald-700 uppercase tracking-wider mb-1">ĐÃ XÁC NHẬN PHÂN CÔNG</div>
            <h4 class="font-bold text-base text-slate-900 mb-1">${t.tour_name}</h4>
            <div class="text-xs text-slate-500 mb-2">${fmtRange(t.departure_date, t.return_date)} · ${t.duration} · ${t.departure_code}</div>
            <div class="text-xs font-semibold text-slate-800 mb-1">${t.passengers_count} khách · Trưởng đoàn: ${t.leader_name}</div>
            <div class="text-xs text-slate-500 mb-3">Điểm đón: ${t.pickup_point}</div>
            <button onclick="openGuideTripPassengers('${t.departure_id}')" class="w-full py-2.5 rounded-xl bg-slate-200 hover:bg-slate-900 hover:text-white text-slate-800 text-xs font-semibold transition">
              Xem chuyến &amp; danh sách khách
            </button>
          </div>
        `).join('') : '<div class="may-card p-6 text-center text-xs text-slate-500">Chưa có lịch phân công nào cho HDV này.</div>'}
      </div>
    `;
  }

  // Page 31: Passenger Check-in List
  else if (state.guideTab === 'passengers') {
    const trip = state.selectedGuideTrip;
    if (!trip) {
      root.innerHTML = '<div class="may-card p-6 text-center text-xs text-slate-500">Chưa chọn chuyến đi.</div>';
      return;
    }

    const allPax = trip.passengers || [];
    const shownPax = allPax.filter(p => {
      if (state.guideFilter === 'missing' && p.checkedIn) return false;
      if (state.guideSearch && !p.name.toLowerCase().includes(state.guideSearch) && !p.phone.includes(state.guideSearch)) return false;
      return true;
    });
    const pct = trip.passengers_count > 0 ? Math.round((trip.checked_in_count / trip.passengers_count) * 100) : 0;

    root.innerHTML = `
      <h1 class="text-2xl font-extrabold text-slate-900 mb-0.5">Danh sách khách</h1>
      <p class="text-xs text-slate-500 mb-4">${trip.departure_code} · ${trip.destination} · ${fmtRange(trip.departure_date, trip.return_date)}</p>

      <div class="rounded-2xl p-4 text-white mb-4 shadow-md" style="background: linear-gradient(135deg, #0077E6 0%, #005BB5 100%);">
        <div class="text-2xl font-extrabold mb-0.5">${trip.checked_in_count} / ${trip.passengers_count} khách</div>
        <div class="text-xs text-sky-100 mb-3">Đã có mặt tại điểm đón · Còn ${Math.max(0, trip.passengers_count - trip.checked_in_count)} khách</div>
        <div class="w-full bg-white/25 h-1.5 rounded-full overflow-hidden">
          <div class="bg-white h-full rounded-full transition-all" style="width: ${pct}%"></div>
        </div>
      </div>

      <input type="text" value="${state.guideSearch}" onkeyup="state.guideSearch=this.value.toLowerCase(); renderGuidePortal()" placeholder="Tìm tên, số điện thoại, mã đơn…" class="may-input mb-3">

      <div class="flex items-center gap-4 text-xs font-semibold mb-4">
        <button onclick="state.guideFilter='all'; renderGuidePortal()" class="${state.guideFilter === 'all' ? 'text-[#0066E6] font-bold' : 'text-slate-500'}">Tất cả (${allPax.length} đơn)</button>
        <button onclick="state.guideFilter='missing'; renderGuidePortal()" class="${state.guideFilter === 'missing' ? 'text-[#0066E6] font-bold' : 'text-slate-500'}">Chưa có mặt (${allPax.filter(p => !p.checkedIn).length})</button>
      </div>

      <div class="space-y-2.5 mb-4">
        ${shownPax.map(p => `
          <div class="may-card p-3.5 flex items-center justify-between">
            <div>
              <div class="font-bold text-sm text-slate-900">${p.name}</div>
              <div class="text-xs text-slate-500">${p.bookingCode} · ${p.type} · ${p.phone}</div>
            </div>
            <button onclick="togglePassengerCheckIn('${p.bookingId}', ${!p.checkedIn})" class="w-8 h-8 rounded-lg flex items-center justify-center text-xs transition ${p.checkedIn ? 'bg-slate-200 text-slate-800' : 'bg-slate-100 text-slate-400 hover:bg-sky-50 hover:text-[#0066E6]'}">
              <i class="fa-solid ${p.checkedIn ? 'fa-check' : 'fa-plus'}"></i>
            </button>
          </div>
        `).join('')}
      </div>

      ${trip.operator_notes?.length ? `
        <div class="rounded-2xl p-4 border mb-6" style="background: #FFF3E0; border-color: #FDE68A;">
          <div class="text-[10px] font-bold text-amber-900 uppercase mb-1">LƯU Ý TỪ ĐIỀU HÀNH</div>
          <p class="text-xs text-amber-950 font-medium">${trip.operator_notes.join(' · ')}</p>
        </div>
      ` : ''}
    `;
  }
}

function openGuideTripPassengers(depId) {
  state.selectedGuideTrip = state.guideTrips.find(t => t.departure_id === depId);
  switchGuideTab('passengers');
}

async function togglePassengerCheckIn(bookingId, checkedIn) {
  await apiFetch('/api/guides/checkin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ booking_id: bookingId, checked_in: checkedIn })
  }, 'guide');
  await loadGuidePortal();
}

// =========================================================================
// INITIALIZE APP
// =========================================================================
window.onload = () => {
  switchAppMode('customer');
};

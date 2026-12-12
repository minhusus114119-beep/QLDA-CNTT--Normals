/**
 * Mây Travel & Mây AI - Client MVC View Controller
 * Kết nối trực tiếp toàn bộ 31 màn hình Figma với REST API Backend
 */

const state = {
  appMode: 'customer', // 'customer' | 'mayai' | 'operator' | 'guide'
  customerScreen: 'home', // 'home' | 'catalog' | 'filter' | 'detail' | 'booking_info' | 'payment' | 'success' | 'orders' | 'order_detail' | 'custom' | 'blog' | 'blog_detail' | 'account' | 'register'
  tours: [],
  selectedTour: null,
  selectedDeparture: null,
  bookingDraft: {
    adults: 2,
    children: 0,
    vehicleType: 'COACH_SLEEPER',
    selectedSeats: [],
    seatMapData: null,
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
  ordersList: [],
  ordersSearch: '',
  orderNotifications: [],
  showAllNotifications: false,
  selectedOrder: null,
  orderDetailTab: 'ticket', // 'ticket' | 'map'
  selectedRouteStopId: null,
  orderMapInstance: null,
  orderMapMarkers: {},
  orderMapSvgZoom: 1,
  customerLocation: null,
  customerLocationStatus: '',
  customerLocationMarker: null,
  customerGuideLine: null,
  orderTimerIntervals: [],
  orderNotice: '',
  blogs: [],
  selectedBlog: null,
  blogCategory: 'Tất cả',
  customStyles: ['Nghỉ dưỡng'],
  user: JSON.parse(localStorage.getItem('may_customer_user') || 'null'),
  authToken: localStorage.getItem('may_customer_token') || null,
  loginNotice: '',
  pendingReturnScreen: null,
  editingProfile: false,
  profileAvatarDraft: null,
  profileNotice: '',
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
  // Bảo vệ các màn hình yêu cầu khách đã đăng nhập (Đơn của tôi & Chi tiết đơn)
  if ((screen === 'orders' || screen === 'order_detail') && !state.authToken) {
    state.loginNotice = 'Vui lòng đăng nhập tài khoản khách hàng để xem đơn của bạn.';
    state.pendingReturnScreen = 'orders';
    screen = 'account';
  }
  clearOrderTimers();
  destroyOrderMap();
  state.customerScreen = screen;
  if (screen === 'detail' && payload) state.selectedTour = payload;
  if (screen === 'blog_detail' && payload) state.selectedBlog = payload;
  if (screen === 'order_detail' && payload) {
    state.selectedOrder = payload;
    state.orderDetailTab = payload._initialTab || 'ticket';
    state.selectedRouteStopId = null;
  }

  // Highlight Bottom Nav
  const mapNav = {
    home: 'home', catalog: 'home', filter: 'home', detail: 'home', booking_info: 'home', payment: 'home', success: 'home', blog: 'home', blog_detail: 'home',
    custom: 'custom',
    orders: 'orders', order_detail: 'orders',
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
            ${['Tất cả', 'Nha Trang', 'Phú Quốc', 'Đà Lạt', 'Đà Nẵng', 'Hạ Long', 'Quy Nhơn'].map(d => `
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
    const totalGuests = state.bookingDraft.adults + state.bookingDraft.children;
    const vType = state.bookingDraft.vehicleType || 'COACH_SLEEPER';

    if (
      !state.bookingDraft.seatMapData ||
      state.bookingDraft.seatMapData.departureId !== dep.id ||
      state.bookingDraft.seatMapData.vehicleType !== vType
    ) {
      try {
        const seatRes = await fetch(`/api/departures/${dep.id}/seats?vehicle_type=${encodeURIComponent(vType)}`);
        const seatJson = await seatRes.json();
        if (seatRes.ok && seatJson.data) {
          state.bookingDraft.seatMapData = seatJson.data;
        }
      } catch {}
    }

    const seatMap = state.bookingDraft.seatMapData || {
      vehicleType: vType,
      vehicleTypeLabel: vType === 'TOUR_BUS' ? 'Xe du lịch (Ghế ngồi 1 tầng · Không ghé trạm)' : 'Xe khách (Giường nằm 2 tầng · Có ghé trạm)',
      vehicleName: dep.vehicleName || 'Xe Mây Travel',
      vehicleCode: dep.vehicleCode || dep.code || '',
      stationName: dep.stationName || dep.pickupPoint || 'Điểm đón',
      dropoffStation: dep.dropoffStation || tour.destination,
      departureTime: dep.departureTime || '08:00',
      estimatedArrivalTime: dep.estimatedArrivalTime || '13:30',
      hasRestStops: vType !== 'TOUR_BUS',
      occupiedSeats: [],
      decks: [
        {
          id: 'deck-1',
          name: vType === 'TOUR_BUS' ? 'Khoang ghế ngồi (1 tầng)' : 'Tầng 1',
          seats: Array.from({ length: dep.maxSeats || 16 }, (_, i) => `A${String(i + 1).padStart(2, '0')}`)
        }
      ]
    };

    const occupiedSet = new Set((seatMap.occupiedSeats || []).map(x => String(x).toUpperCase()));
    state.bookingDraft.selectedSeats = (state.bookingDraft.selectedSeats || []).filter(seat => !occupiedSet.has(seat)).slice(0, totalGuests);
    const selectedSet = new Set(state.bookingDraft.selectedSeats);

    root.innerHTML = `
      <h1 class="text-2xl font-extrabold text-slate-900 mb-1">Thông tin đặt chỗ</h1>
      <div class="text-xs font-semibold text-slate-500 mb-4 flex items-center gap-2">
        <span class="text-[#0066E6]">01 Thông tin &amp; Chọn ghế</span> — <span>02 Thanh toán</span>
      </div>

      <div class="may-card p-3 flex items-center gap-3 mb-5">
        <img src="${tour.featuredImage}" class="w-16 h-16 rounded-xl object-cover">
        <div>
          <div class="font-bold text-sm text-slate-900">${tour.name}</div>
          <div class="text-xs text-slate-500">${fmtRange(dep.departureDate, dep.returnDate)} · ${tour.durationDays}N${tour.durationNights}Đ</div>
          <div class="text-[11px] text-slate-400">Khởi hành từ ${tour.departureCity || 'TP.HCM'} · Còn ${seatMap.availableSeats ?? dep.availableSeats} chỗ</div>
        </div>
      </div>

      <h3 class="font-bold text-base text-slate-900 mb-3">Thông tin liên hệ</h3>
      <div class="space-y-3 mb-5">
        <div>
          <label class="text-xs font-semibold text-slate-600 block mb-1">Họ và tên *</label>
          <input id="bk-name" type="text" value="${escapeOrderHtml(state.bookingDraft.contactName)}" class="may-input">
        </div>
        <div>
          <label class="text-xs font-semibold text-slate-600 block mb-1">Số điện thoại *</label>
          <input id="bk-phone" type="text" value="${escapeOrderHtml(state.bookingDraft.contactPhone)}" class="may-input">
        </div>
        <div>
          <label class="text-xs font-semibold text-slate-600 block mb-1">Email nhận xác nhận *</label>
          <input id="bk-email" type="email" value="${escapeOrderHtml(state.bookingDraft.contactEmail)}" class="may-input">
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

      <div class="may-card p-3.5 mb-5 flex items-center justify-between">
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

      <!-- Chọn loại xe: Xe du lịch vs Xe khách -->
      <h3 class="font-bold text-base text-slate-900 mb-2">Chọn loại xe di chuyển</h3>
      <div class="grid grid-cols-2 gap-2.5 mb-3">
        <button type="button" onclick="selectBookingVehicleType('TOUR_BUS')" class="p-3 rounded-2xl border text-left transition ${vType === 'TOUR_BUS' ? 'border-[#0066E6] bg-[#EAF2FE]/70 ring-1 ring-[#0066E6]' : 'border-slate-200 bg-white hover:border-slate-300'}">
          <div class="flex items-center justify-between mb-1">
            <span class="text-xs font-extrabold text-slate-900"><i class="fa-solid fa-van-shuttle text-[#0066E6] mr-1"></i>Xe du lịch</span>
            ${vType === 'TOUR_BUS' ? '<i class="fa-solid fa-circle-check text-[#0066E6] text-xs"></i>' : ''}
          </div>
          <p class="text-[11px] text-slate-600 leading-snug">Ghế ngồi 1 tầng · Chạy thẳng không ghé trạm</p>
        </button>
        <button type="button" onclick="selectBookingVehicleType('COACH_SLEEPER')" class="p-3 rounded-2xl border text-left transition ${vType === 'COACH_SLEEPER' ? 'border-[#0066E6] bg-[#EAF2FE]/70 ring-1 ring-[#0066E6]' : 'border-slate-200 bg-white hover:border-slate-300'}">
          <div class="flex items-center justify-between mb-1">
            <span class="text-xs font-extrabold text-slate-900"><i class="fa-solid fa-bus text-[#0066E6] mr-1"></i>Xe khách</span>
            ${vType === 'COACH_SLEEPER' ? '<i class="fa-solid fa-circle-check text-[#0066E6] text-xs"></i>' : ''}
          </div>
          <p class="text-[11px] text-slate-600 leading-snug">Giường nằm 2 tầng · Có ghé trạm dừng chân</p>
        </button>
      </div>

      <!-- Thông tin chuyến xe theo loại xe -->
      <div class="rounded-2xl p-3.5 bg-[#F4F8FF] border border-sky-100 text-xs space-y-1.5 mb-5">
        <div class="font-bold text-[#0066E6] text-[11px] uppercase tracking-wider">${escapeOrderHtml(seatMap.vehicleTypeLabel)}</div>
        <div class="flex justify-between gap-2"><span class="text-slate-500">Chuyến xe</span><strong class="text-slate-900 text-right">${escapeOrderHtml(seatMap.vehicleName)} (${escapeOrderHtml(seatMap.vehicleCode)})</strong></div>
        <div class="flex justify-between gap-2"><span class="text-slate-500">Điểm đi</span><strong class="text-slate-900 text-right">${escapeOrderHtml(seatMap.stationName)}</strong></div>
        <div class="flex justify-between gap-2"><span class="text-slate-500">Điểm kết thúc</span><strong class="text-slate-900 text-right">${escapeOrderHtml(seatMap.dropoffStation)}</strong></div>
        <div class="flex justify-between gap-2"><span class="text-slate-500">Xuất phát · Dự đoán đến</span><strong class="text-emerald-700 text-right">${escapeOrderHtml(seatMap.departureTime)} → ${escapeOrderHtml(seatMap.estimatedArrivalTime)}</strong></div>
      </div>

      <!-- Sơ đồ chọn ghế cho bạn & gia đình -->
      <div class="may-card p-4 mb-5">
        <div class="flex items-center justify-between mb-2">
          <div>
            <h3 class="font-bold text-base text-slate-900">Chọn chỗ ngồi / giường</h3>
            <p class="text-[11px] text-slate-500">Tích chọn ${totalGuests} ghế cho bạn &amp; gia đình</p>
          </div>
          <span class="px-2.5 py-1 rounded-xl text-xs font-extrabold ${state.bookingDraft.selectedSeats.length === totalGuests ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">
            ${state.bookingDraft.selectedSeats.length} / ${totalGuests} ghế
          </span>
        </div>

        <div class="flex flex-wrap items-center gap-3 text-[11px] text-slate-600 py-2 mb-3 border-y border-slate-100">
          <span class="inline-flex items-center gap-1.5"><span class="w-4 h-4 rounded border border-slate-300 bg-white inline-block"></span>Còn trống</span>
          <span class="inline-flex items-center gap-1.5"><span class="w-4 h-4 rounded bg-[#0066E6] inline-block"></span>Bạn chọn</span>
          <span class="inline-flex items-center gap-1.5"><span class="w-4 h-4 rounded bg-rose-500 inline-block"></span>Đã có người đặt</span>
        </div>

        <div class="space-y-4">
          ${(seatMap.decks || []).map((deck, dIdx) => `
            <div class="bg-slate-50 rounded-2xl p-3 border border-slate-200/80">
              <div class="flex items-center justify-between mb-2.5">
                <span class="text-[11px] font-extrabold text-slate-700 uppercase tracking-wider">${escapeOrderHtml(deck.name)}</span>
                ${dIdx === 0 ? '<span class="text-[10px] text-slate-400 font-semibold"><i class="fa-solid fa-steering-wheel mr-1"></i>Phía đầu xe</span>' : ''}
              </div>
              <div class="grid ${vType === 'TOUR_BUS' ? 'grid-cols-4' : 'grid-cols-3'} gap-2">
                ${(deck.seats || []).map(seat => {
                  const isOccupied = occupiedSet.has(seat);
                  const isSelected = selectedSet.has(seat);
                  const btnClass = isOccupied
                    ? 'bg-rose-500 text-white border-rose-600 cursor-not-allowed opacity-90'
                    : isSelected
                      ? 'bg-[#0066E6] text-white border-[#0052BD] shadow-sm ring-2 ring-sky-200'
                      : 'bg-white text-slate-800 border-slate-200 hover:border-[#0066E6]';
                  const icon = vType === 'COACH_SLEEPER' ? 'fa-bed' : 'fa-chair';
                  return `
                    <button
                      type="button"
                      ${isOccupied ? 'disabled title="Ghế đã có người đặt"' : `onclick="toggleBookingSeat('${seat}')"`}
                      class="py-2 px-1.5 rounded-xl border text-xs font-bold flex flex-col items-center justify-center gap-0.5 transition ${btnClass}"
                    >
                      <i class="fa-solid ${icon} text-[11px]"></i>
                      <span class="font-mono text-[11px]">${seat}</span>
                    </button>
                  `;
                }).join('')}
              </div>
            </div>
          `).join('')}
        </div>

        ${state.bookingDraft.selectedSeats.length > 0 ? `
          <div class="mt-3 pt-2.5 border-t border-slate-100 text-xs flex items-center justify-between">
            <span class="text-slate-500">Ghế đã chọn:</span>
            <strong class="font-mono text-[#0066E6]">${state.bookingDraft.selectedSeats.join(', ')}</strong>
          </div>
        ` : ''}
      </div>

      <div class="mb-5">
        <label class="text-xs font-semibold text-slate-600 block mb-1">Ghi chú cho chuyến đi</label>
        <input id="bk-notes" type="text" value="${escapeOrderHtml(state.bookingDraft.notes)}" placeholder="Ví dụ: Ăn chay, ngồi gần gia đình…" class="may-input">
      </div>

      <div class="may-card p-4 bg-white">
        <div class="flex items-center justify-between mb-3">
          <span class="text-sm font-semibold text-slate-700">Tổng cộng · ${totalGuests} khách</span>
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
          ${h.vehicle_type_label ? `<div class="flex justify-between text-slate-600 gap-2"><span>Loại xe</span><strong class="text-right">${escapeOrderHtml(h.vehicle_type_label)}</strong></div>` : ''}
          ${(h.seat_numbers && h.seat_numbers.length) ? `<div class="flex justify-between text-slate-600"><span>Số ghế đã đặt</span><strong class="font-mono text-[#0066E6]">${h.seat_numbers.join(', ')}</strong></div>` : ''}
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
    clearOrderTimers();
    const res = await apiFetch('/api/bookings');
    if (res.status === 401) {
      logoutCustomer();
      state.loginNotice = 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
      navigateCustomer('account');
      return;
    }
    const data = await res.json();
    const all = data.data || [];
    state.ordersList = all;
    state.orderNotifications = data.notifications || [];
    updateOrdersBadge(state.orderNotifications);

    const unreadCount = state.orderNotifications.filter(n => !n.read).length;
    const query = (state.ordersSearch || '').trim().toLowerCase();
    const filteredAll = !query
      ? all
      : all.filter(b =>
          (b.bookingCode || '').toLowerCase().includes(query) ||
          (b.tour?.name || '').toLowerCase().includes(query) ||
          (b.tour?.destination || '').toLowerCase().includes(query) ||
          (b.departure?.vehicleName || '').toLowerCase().includes(query)
        );

    const upcoming = filteredAll.filter(b => b.status === 'DEPOSITED' || b.status === 'PAID_FULL');
    const pending = filteredAll.filter(b => b.status === 'PENDING_HOLD');
    const past = filteredAll.filter(b => ['CANCELLED', 'HOLD_EXPIRED', 'REFUNDED'].includes(b.status));

    const shown = state.ordersTab === 'upcoming' ? upcoming : state.ordersTab === 'pending' ? pending : past;

    root.innerHTML = `
      <div class="flex items-start justify-between gap-2 mb-1">
        <div>
          <h1 class="text-2xl font-extrabold text-slate-900">Đơn của tôi</h1>
          <p class="text-sm text-slate-500">Thông báo vé tour xe, chi tiết chuyến đi &amp; bản đồ.</p>
        </div>
        <button onclick="navigateCustomer('catalog')" class="text-xs font-bold text-[#0066E6] bg-[#EAF2FE] px-3 py-1.5 rounded-xl whitespace-nowrap mt-1">+ Đặt vé</button>
      </div>

      ${state.orderNotice ? `
        <div class="my-3 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center justify-between gap-2">
          <span><i class="fa-solid fa-circle-check mr-1.5"></i>${escapeOrderHtml(state.orderNotice)}</span>
          <button onclick="state.orderNotice=''; renderCustomerScreen()" class="text-emerald-700 font-bold">✕</button>
        </div>
      ` : '<div class="mb-3"></div>'}

      ${state.orderNotifications.length > 0 ? `
        <div class="may-card p-3.5 mb-4 border-sky-200 bg-gradient-to-br from-[#F4F8FF] to-white">
          <div class="flex items-center justify-between mb-2">
            <div class="flex items-center gap-2">
              <span class="w-6 h-6 rounded-lg bg-[#0066E6] text-white flex items-center justify-center text-xs"><i class="fa-solid fa-bell"></i></span>
              <span class="text-xs font-extrabold text-slate-900">Thông báo vé tour đã lưu (${state.orderNotifications.length})</span>
              ${unreadCount > 0 ? `<span class="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold">${unreadCount} mới</span>` : ''}
            </div>
            ${unreadCount > 0 ? `<button onclick="markAllOrderNotificationsRead()" class="text-[11px] font-bold text-[#0066E6] hover:underline">Đánh dấu đã đọc</button>` : ''}
          </div>
          <div class="space-y-2">
            ${(state.showAllNotifications ? state.orderNotifications : state.orderNotifications.slice(0, 3)).map(n => `
              <div class="rounded-xl p-2.5 border text-xs ${n.read ? 'bg-white border-slate-100' : 'bg-[#EAF2FE]/70 border-sky-200'}">
                <div class="flex items-start justify-between gap-2 mb-1">
                  <div class="font-bold text-slate-900 flex items-center gap-1.5">
                    ${!n.read ? '<span class="w-2 h-2 rounded-full bg-[#0066E6] inline-block flex-shrink-0"></span>' : ''}
                    <span>${escapeOrderHtml(n.title)}</span>
                  </div>
                  <span class="text-[10px] text-slate-400 whitespace-nowrap">${fmtDate(n.createdAt)}</span>
                </div>
                <p class="text-[11px] text-slate-600 leading-relaxed mb-2">${escapeOrderHtml(n.message)}</p>
                <div class="flex gap-2">
                  <button onclick="openOrderDetail('${n.bookingId}', 'ticket', '${escapeOrderHtml(n.bookingCode)}')" class="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-800 text-[11px] font-semibold hover:border-sky-400">Xem chi tiết vé</button>
                  <button onclick="openOrderDetail('${n.bookingId}', 'map', '${escapeOrderHtml(n.bookingCode)}')" class="px-2.5 py-1 rounded-lg bg-[#0066E6] text-white text-[11px] font-semibold">Lịch trình &amp; Bản đồ</button>
                </div>
              </div>
            `).join('')}
          </div>
          ${state.orderNotifications.length > 3 ? `
            <button onclick="state.showAllNotifications=!state.showAllNotifications; renderCustomerScreen()" class="w-full mt-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold transition">
              ${state.showAllNotifications ? 'Thu gọn thông báo' : `Xem tất cả ${state.orderNotifications.length} thông báo đã lưu`}
            </button>
          ` : ''}
        </div>
      ` : `
        <div class="may-card p-3 mb-4 bg-slate-50 border-slate-200 flex items-center gap-2.5 text-xs text-slate-500">
          <i class="fa-regular fa-bell text-slate-400"></i>
          <span>Các thông báo giữ chỗ, đặt cọc và xuất vé tour sẽ được lưu tự động tại đây.</span>
        </div>
      `}

      <div class="relative mb-3.5">
        <i class="fa-solid fa-magnifying-glass text-xs text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"></i>
        <input id="orders-search-input" type="text" value="${escapeOrderHtml(state.ordersSearch)}" oninput="handleOrdersSearch(this.value)" placeholder="Tìm theo mã đơn (VD: MY261209), tên tour hoặc chuyến xe…" class="may-input pl-9 pr-8 py-2.5 text-xs">
        ${state.ordersSearch ? `<button onclick="state.ordersSearch=''; renderCustomerScreen()" class="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 text-xs">✕</button>` : ''}
      </div>

      <div class="flex items-center gap-2 text-xs font-semibold mb-4 overflow-x-auto no-scrollbar pb-0.5">
        <button onclick="state.ordersTab='upcoming'; renderCustomerScreen()" class="px-3 py-1.5 rounded-xl whitespace-nowrap transition ${state.ordersTab === 'upcoming' ? 'bg-[#EAF2FE] text-[#0066E6] font-bold' : 'bg-white border border-slate-200 text-slate-500'}">Sắp đi (${upcoming.length})</button>
        <button onclick="state.ordersTab='pending'; renderCustomerScreen()" class="px-3 py-1.5 rounded-xl whitespace-nowrap transition ${state.ordersTab === 'pending' ? 'bg-amber-50 text-amber-700 font-bold border border-amber-200' : 'bg-white border border-slate-200 text-slate-500'}">Chờ thanh toán (${pending.length})</button>
        <button onclick="state.ordersTab='past'; renderCustomerScreen()" class="px-3 py-1.5 rounded-xl whitespace-nowrap transition ${state.ordersTab === 'past' ? 'bg-slate-200 text-slate-800 font-bold' : 'bg-white border border-slate-200 text-slate-500'}">Đã huỷ / Hết hạn (${past.length})</button>
      </div>

      <div class="space-y-4 mb-5" id="orders-list-container">
        ${shown.length > 0 ? shown.map(b => renderOrderCardHTML(b)).join('') : `
          <div class="may-card p-6 text-center">
            <div class="w-11 h-11 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-2.5 text-lg">
              <i class="fa-solid fa-suitcase-rolling"></i>
            </div>
            <div class="text-sm font-bold text-slate-800 mb-1">${query ? 'Không tìm thấy đơn phù hợp' : 'Chưa có đơn hàng nào trong mục này'}</div>
            <p class="text-xs text-slate-500 mb-3">${query ? 'Thử xoá từ khoá hoặc kiểm tra ở nhóm trạng thái khác.' : 'Khám phá các hành trình đang mở bán để lên kế hoạch chuyến đi mới nhé.'}</p>
            ${query
              ? `<button onclick="state.ordersSearch=''; renderCustomerScreen()" class="px-4 py-2 rounded-xl bg-slate-200 text-slate-800 text-xs font-semibold">Xoá tìm kiếm</button>`
              : `<button onclick="navigateCustomer('catalog')" class="px-4 py-2 rounded-xl bg-[#0066E6] text-white text-xs font-semibold">Khám phá tour ngay</button>`
            }
          </div>
        `}
      </div>

      <div class="rounded-2xl p-4 mb-4" style="background: #EAF2FE;">
        <h4 class="font-bold text-sm text-slate-900 mb-1">Chuyến đi đang đến gần!</h4>
        <p class="text-xs text-slate-600 mb-2">Kiểm tra bến xe, số ghế và các trạm dừng chân dọc tuyến trong mục Lịch trình &amp; Bản đồ.</p>
        <button onclick="navigateCustomer('blog')" class="text-xs font-bold text-[#0066E6]">Xem hướng dẫn chuẩn bị →</button>
      </div>

      <button onclick="openFloatingMayAI()" class="w-full text-center text-xs font-bold text-[#0066E6] py-2">Cần hỗ trợ? Chat cùng Mây</button>
    `;

    startOrderCountdowns(shown);
  }

  else if (s === 'order_detail') {
    clearOrderTimers();
    destroyOrderMap();
    const targetId = state.selectedOrder?.id || state.selectedOrder?.bookingCode;
    if (!targetId) {
      navigateCustomer('orders');
      return;
    }

    const res = await apiFetch(`/api/bookings/${targetId}`);
    if (res.status === 401) {
      logoutCustomer();
      state.loginNotice = 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
      navigateCustomer('account');
      return;
    }
    const payload = await res.json();
    if (res.status !== 200 || !payload.data) {
      root.innerHTML = `
        <button onclick="navigateCustomer('orders')" class="text-xs font-bold text-[#0066E6] mb-3 inline-flex items-center gap-1">← Đơn của tôi</button>
        <div class="may-card p-6 text-center text-sm text-slate-600">${escapeOrderHtml(payload.message || 'Không thể tải chi tiết đơn hàng.')}</div>
      `;
      return;
    }

    const b = payload.data;
    state.selectedOrder = b;
    const meta = getOrderStatusMeta(b.status);
    const totalGuests = (b.adultsCount || 0) + (b.childrenCount || 0);
    const paidAmount = b.status === 'PAID_FULL' ? b.totalAmount : b.status === 'DEPOSITED' ? b.depositAmount : 0;
    const paidPct = b.totalAmount > 0 ? Math.min(100, Math.round((paidAmount / b.totalAmount) * 100)) : 0;
    const qrData = encodeURIComponent(`MAY_ETICKET|${b.bookingCode}|${b.status}|${totalGuests}PAX|SEAT:${(b.seatNumbers || []).join(',')}`);
    const isTourBus = b.vehicleType === 'TOUR_BUS' || b.vehicleInfo?.hasRestStops === false || b.departure?.hasRestStops === false;
    const routeMap = b.tour?.routeMap || getFallbackRouteMap(b);
    const stops = isTourBus ? [] : (routeMap.stops || []);
    if (!state.selectedRouteStopId || !stops.some(st => st.id === state.selectedRouteStopId)) {
      state.selectedRouteStopId = stops[0]?.id || null;
    }
    const activeStop = stops.find(st => st.id === state.selectedRouteStopId) || stops[0] || null;
    const seatList = (b.seatNumbers && b.seatNumbers.length > 0)
      ? b.seatNumbers
      : Array.from({ length: totalGuests }, (_, idx) => `A${String(idx + 1).padStart(2, '0')}`);

    root.innerHTML = `
      <div class="flex items-center justify-between mb-3">
        <button onclick="navigateCustomer('orders')" class="text-xs font-bold text-[#0066E6] inline-flex items-center gap-1">
          <i class="fa-solid fa-chevron-left"></i> Đơn của tôi
        </button>
        <span class="text-[11px] font-mono font-bold text-slate-500">${escapeOrderHtml(b.bookingCode)}</span>
      </div>

      ${state.orderNotice ? `
        <div class="mb-3 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center justify-between gap-2">
          <span><i class="fa-solid fa-circle-check mr-1.5"></i>${escapeOrderHtml(state.orderNotice)}</span>
          <button onclick="state.orderNotice=''; renderCustomerScreen()" class="text-emerald-700 font-bold">✕</button>
        </div>
      ` : ''}

      <!-- 2 Tab cạnh nhau: Chi tiết vé | Lịch trình & Bản đồ -->
      <div class="grid grid-cols-2 gap-2 p-1 bg-slate-200/70 rounded-2xl mb-4">
        <button onclick="switchOrderDetailTab('ticket')" class="py-2.5 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 ${state.orderDetailTab === 'ticket' ? 'bg-white text-[#0066E6] shadow-sm' : 'text-slate-600'}">
          <i class="fa-solid fa-ticket"></i> Chi tiết vé
        </button>
        <button onclick="switchOrderDetailTab('map')" class="py-2.5 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 ${state.orderDetailTab === 'map' ? 'bg-white text-[#0066E6] shadow-sm' : 'text-slate-600'}">
          <i class="fa-solid fa-map-location-dot"></i> Lịch trình &amp; Bản đồ
        </button>
      </div>

      ${state.orderDetailTab === 'ticket' ? `
        <!-- E-Ticket & Vehicle Info Card -->
        <div class="may-card overflow-hidden mb-4">
          ${b.tour?.featuredImage ? `
            <div class="relative h-36">
              <img src="${b.tour.featuredImage}" class="w-full h-full object-cover">
              <div class="absolute inset-0 bg-gradient-to-t from-slate-900/80 via-slate-900/20 to-transparent"></div>
              <span class="absolute top-3 left-3 px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider ${meta.badgeClass}">${meta.label}</span>
              <div class="absolute bottom-3 left-4 right-4 text-white">
                <div class="text-[11px] font-mono opacity-90">${escapeOrderHtml(b.bookingCode)} · ${escapeOrderHtml(b.departure?.vehicleCode || b.departure?.code || '')}</div>
                <h1 class="text-base font-extrabold leading-snug">${escapeOrderHtml(b.tour?.name || 'Tour du lịch Mây')}</h1>
              </div>
            </div>
          ` : ''}

          <div class="p-4 space-y-3 text-xs">
            ${b.status === 'PENDING_HOLD' ? `
              <div class="rounded-xl p-3 bg-amber-50 border border-amber-200 flex items-center justify-between">
                <div>
                  <div class="font-bold text-amber-900">Đang giữ ${totalGuests} chỗ (${seatList.join(', ')})</div>
                  <div class="text-[11px] text-amber-700">Hoàn tất cọc trước khi hết hạn giữ chỗ</div>
                </div>
                <span id="order-hold-timer-${b.id}" class="font-mono text-base font-extrabold text-amber-900">--:--</span>
              </div>
            ` : ''}

            <div class="grid grid-cols-2 gap-2.5">
              <div class="bg-slate-50 rounded-xl p-2.5">
                <div class="text-[10px] text-slate-400 font-bold uppercase mb-0.5">Ngày đi – về</div>
                <div class="font-bold text-slate-900">${b.departure ? fmtRange(b.departure.departureDate, b.departure.returnDate) : 'Đang cập nhật'}</div>
              </div>
              <div class="bg-slate-50 rounded-xl p-2.5">
                <div class="text-[10px] text-slate-400 font-bold uppercase mb-0.5">Lịch đi</div>
                <div class="font-bold text-slate-900">${b.tour?.durationDays || 3} ngày ${b.tour?.durationNights || 2} đêm</div>
              </div>
              <div class="bg-slate-50 rounded-xl p-2.5">
                <div class="text-[10px] text-slate-400 font-bold uppercase mb-0.5">Thời gian xuất phát</div>
                <div class="font-bold text-[#0066E6]">${escapeOrderHtml(b.departure?.departureTime || '08:00')} · ${fmtDate(b.departure?.departureDate)}</div>
              </div>
              <div class="bg-slate-50 rounded-xl p-2.5">
                <div class="text-[10px] text-slate-400 font-bold uppercase mb-0.5">Dự kiến đến nơi</div>
                <div class="font-bold text-emerald-700">${escapeOrderHtml(b.departure?.estimatedArrivalTime || '13:30')}</div>
              </div>
            </div>

            <!-- Thông tin chuyến xe, bến xe & số ghế -->
            <div class="rounded-2xl p-3.5 bg-[#F4F8FF] border border-sky-100 space-y-2">
              <div class="flex items-center justify-between">
                <span class="text-[10px] font-bold uppercase tracking-wider text-[#0066E6]"><i class="fa-solid fa-bus mr-1"></i> THÔNG TIN CHUYẾN XE &amp; BẾN XE</span>
                <button onclick="switchOrderDetailTab('map')" class="text-[11px] font-bold text-[#0066E6] underline">Xem bản đồ tuyến →</button>
              </div>
              <div class="flex justify-between gap-2"><span class="text-slate-500">Loại xe</span><strong class="text-[#0066E6] text-right">${escapeOrderHtml(b.vehicleTypeLabel || b.departure?.vehicleTypeLabel || 'Xe khách (Giường nằm 2 tầng · Có ghé trạm)')}</strong></div>
              <div class="flex justify-between gap-2"><span class="text-slate-500">Tên chuyến xe</span><strong class="text-slate-900 text-right">${escapeOrderHtml(b.departure?.vehicleName || 'Xe Limousine Mây Travel')}</strong></div>
              <div class="flex justify-between gap-2"><span class="text-slate-500">Mã hiệu chuyến xe</span><strong class="font-mono text-slate-900 text-right">${escapeOrderHtml(b.departure?.vehicleCode || b.departure?.code || 'MAY-01')}</strong></div>
              <div class="flex justify-between gap-2"><span class="text-slate-500">${isTourBus ? 'Điểm đi' : 'Bến xe đón'}</span><strong class="text-slate-900 text-right">${escapeOrderHtml(b.departure?.stationName || b.departure?.pickupPoint || 'Đang cập nhật')}</strong></div>
              ${b.departure?.dropoffStation ? `<div class="flex justify-between gap-2"><span class="text-slate-500">${isTourBus ? 'Điểm kết thúc' : 'Bến xe trả'}</span><strong class="text-slate-900 text-right">${escapeOrderHtml(b.departure.dropoffStation)}</strong></div>` : ''}
              <div class="flex items-center justify-between gap-2 pt-1.5 border-t border-sky-200/70">
                <span class="text-slate-500">Số ghế của bạn (${seatList.length} ghế)</span>
                <div class="flex flex-wrap gap-1 justify-end">
                  ${seatList.map(seat => `<span class="px-2 py-0.5 rounded-md bg-[#0066E6] text-white font-mono font-bold text-[11px]">${escapeOrderHtml(seat)}</span>`).join('')}
                </div>
              </div>
            </div>

            <div class="bg-slate-50 rounded-xl p-3 space-y-1.5">
              <div class="flex justify-between gap-2"><span class="text-slate-500">Hành khách</span><strong class="text-slate-900 text-right">${b.adultsCount} người lớn${b.childrenCount ? ` · ${b.childrenCount} trẻ em` : ''}</strong></div>
              <div class="flex justify-between gap-2"><span class="text-slate-500">Người đặt vé</span><strong class="text-slate-900 text-right">${escapeOrderHtml(b.contactName)} · ${escapeOrderHtml(b.contactPhone)}</strong></div>
              ${b.contactEmail ? `<div class="flex justify-between gap-2"><span class="text-slate-500">Email nhận vé</span><strong class="text-slate-900 text-right">${escapeOrderHtml(b.contactEmail)}</strong></div>` : ''}
              ${b.notes ? `<div class="flex justify-between gap-2"><span class="text-slate-500">Ghi chú</span><strong class="text-slate-900 text-right">${escapeOrderHtml(b.notes)}</strong></div>` : ''}
            </div>

            ${(b.status === 'DEPOSITED' || b.status === 'PAID_FULL') ? `
              <div class="border-t border-dashed border-slate-200 pt-3 flex items-center gap-3.5">
                <div class="w-24 h-24 rounded-xl border border-slate-200 bg-white p-1.5 flex-shrink-0 flex items-center justify-center">
                  <img src="https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${qrData}" alt="QR Vé điện tử ${escapeOrderHtml(b.bookingCode)}" class="w-full h-full object-contain">
                </div>
                <div>
                  <div class="text-[10px] font-bold uppercase tracking-wider text-[#0066E6] mb-0.5">VÉ ĐIỆN TỬ (E-TICKET)</div>
                  <div class="font-mono font-extrabold text-sm text-slate-900 mb-1">${escapeOrderHtml(b.bookingCode)} · Ghế ${seatList.join(', ')}</div>
                  <p class="text-[11px] text-slate-500 leading-relaxed">Xuất trình mã QR này tại ${escapeOrderHtml(b.departure?.stationName || 'bến xe đón')} cho nhân viên/HDV để lên xe.</p>
                  ${b.checkedIn ? `<span class="inline-block mt-1.5 text-[10px] font-bold bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-md"><i class="fa-solid fa-check mr-1"></i>Đã điểm danh</span>` : ''}
                </div>
              </div>
            ` : ''}
          </div>
        </div>

        <!-- Tour Guide Assignment Card -->
        <div class="may-card p-4 mb-4">
          <div class="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">HƯỚNG DẪN VIÊN PHỤ TRÁCH</div>
          ${b.guide ? `
            <div class="flex items-center justify-between gap-3">
              <div class="flex items-center gap-3">
                <div class="w-10 h-10 rounded-full bg-[#EAF2FE] text-[#0066E6] font-extrabold text-sm flex items-center justify-center">
                  <i class="fa-solid fa-user-tie"></i>
                </div>
                <div>
                  <div class="font-bold text-sm text-slate-900">${escapeOrderHtml(b.guide.fullName)}</div>
                  <div class="text-xs text-slate-500">${escapeOrderHtml(b.guide.code)} · ${b.guide.rating || 4.9}/5 · ${(b.guide.languages || ['Việt']).join(', ')}</div>
                </div>
              </div>
              <a href="tel:${escapeOrderHtml(b.guide.phone)}" class="px-3 py-2 rounded-xl bg-[#EAF2FE] text-[#0066E6] text-xs font-bold whitespace-nowrap">
                <i class="fa-solid fa-phone mr-1"></i>${escapeOrderHtml(b.guide.phone)}
              </a>
            </div>
          ` : `
            <p class="text-xs text-slate-500">Điều hành đang phân công hướng dẫn viên cho lịch khởi hành này và sẽ cập nhật trước ngày đi.</p>
          `}
        </div>

        <!-- Payment Summary & History -->
        <div class="may-card p-4 mb-4 text-xs">
          <div class="flex items-center justify-between mb-2">
            <span class="text-[11px] font-bold text-slate-400 uppercase tracking-wider">CHI TIẾT THANH TOÁN</span>
            <span class="font-bold text-[#0066E6]">${paidPct}% đã thanh toán</span>
          </div>
          <div class="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden mb-3">
            <div class="h-full bg-[#0066E6] rounded-full transition-all" style="width: ${paidPct}%"></div>
          </div>
          <div class="space-y-1.5">
            <div class="flex justify-between text-slate-600"><span>Tổng giá trị đơn</span><strong class="text-slate-900">${fmtVND(b.totalAmount)}</strong></div>
            <div class="flex justify-between text-slate-600"><span>Tiền cọc (30%)</span><strong class="text-slate-900">${fmtVND(b.depositAmount)}</strong></div>
            <div class="flex justify-between text-slate-600"><span>Đã thanh toán</span><strong class="text-emerald-700">${fmtVND(paidAmount)}</strong></div>
            ${b.status === 'DEPOSITED' ? `
              <div class="flex justify-between text-[#0066E6] font-bold pt-1.5 border-t border-slate-100">
                <span>Còn lại cần thanh toán (trước ${b.departure ? fmtDate(b.departure.bookingDeadline) : ''})</span>
                <span>${fmtVND(b.remainingAmount)}</span>
              </div>
            ` : ''}
          </div>

          ${(b.payments && b.payments.length > 0) ? `
            <div class="mt-3 pt-3 border-t border-slate-100">
              <div class="text-[11px] font-bold text-slate-400 uppercase mb-2">Lịch sử giao dịch</div>
              <div class="space-y-2">
                ${b.payments.map(p => `
                  <div class="flex items-center justify-between bg-slate-50 rounded-xl px-3 py-2">
                    <div>
                      <div class="font-semibold text-slate-800">${p.paymentType === 'DEPOSIT' ? 'Đặt cọc 30%' : p.paymentType === 'REMAINING' ? 'Quyết toán 70%' : p.paymentType === 'FULL' ? 'Thanh toán 100%' : 'Hoàn tiền'} · ${escapeOrderHtml(p.gateway || 'PAYOS')}</div>
                      <div class="text-[10px] font-mono text-slate-400">${escapeOrderHtml(p.transactionId)} · ${fmtDate(p.createdAt)}</div>
                    </div>
                    <strong class="text-emerald-700">+${fmtVND(p.amount)}</strong>
                  </div>
                `).join('')}
              </div>
            </div>
          ` : ''}
        </div>

        <!-- BR-03 Refund Preview (For active/cancellable orders) -->
        ${b.refundPreview && ['PENDING_HOLD', 'DEPOSITED', 'PAID_FULL'].includes(b.status) ? `
          <div class="rounded-2xl p-4 mb-4 border" style="background: #FFF8EB; border-color: #FDE68A;">
            <div class="text-[10px] font-bold text-amber-900 uppercase tracking-wider mb-1">CHÍNH SÁCH HUỶ TOUR (BR-03)</div>
            <p class="text-xs text-amber-950 mb-1">${escapeOrderHtml(b.refundPreview.reason)}</p>
            <div class="text-xs font-bold text-amber-900">Ước tính hoàn nếu huỷ hôm nay: ${fmtVND(b.refundPreview.refundAmount)} (${b.refundPreview.refundPercentage}%)</div>
          </div>
        ` : ''}

        <!-- Action Buttons -->
        <div class="space-y-2.5 mb-6">
          ${b.status === 'PENDING_HOLD' ? `
            <button onclick="openOrderPayModal('${b.id}', 'DEPOSIT')" class="may-btn-dark w-full py-3.5 text-sm">Thanh toán đặt cọc · ${fmtVND(b.depositAmount)}</button>
            <button onclick="openOrderCancelModal('${b.id}')" class="w-full py-3 rounded-xl bg-rose-50 text-rose-600 text-xs font-bold">Huỷ giữ chỗ</button>
          ` : ''}
          ${b.status === 'DEPOSITED' ? `
            <button onclick="openOrderPayModal('${b.id}', 'REMAINING')" class="may-btn-blue w-full py-3.5 text-sm">Thanh toán phần còn lại · ${fmtVND(b.remainingAmount)}</button>
            <button onclick="openOrderCancelModal('${b.id}')" class="w-full py-3 rounded-xl bg-rose-50 text-rose-600 text-xs font-bold">Yêu cầu huỷ đơn &amp; hoàn tiền</button>
          ` : ''}
          ${b.tour?.id ? `
            <button onclick="openCustomerTourById('${b.tour.id}')" class="w-full py-3 rounded-xl bg-slate-200/80 hover:bg-slate-300 text-slate-800 text-xs font-semibold transition">
              ${['CANCELLED', 'HOLD_EXPIRED', 'REFUNDED'].includes(b.status) ? 'Đặt lại tour này' : 'Xem thông tin tour gốc'}
            </button>
          ` : ''}
        </div>
      ` : `
        <!-- TAB 2: LỊCH TRÌNH & BẢN ĐỒ TUYẾN CỐ ĐỊNH + VỊ TRÍ KHÁCH + GIAO THÔNG 3 MÀU -->
        ${(() => {
          const trafficSegs = getRouteTrafficSegments(b, routeMap);
          const totalDelay = trafficSegs.reduce((sum, seg) => sum + (seg.delayMinutes || 0), 0);
          const custLoc = state.customerLocation;
          const distToOrigin = custLoc ? calcDistanceKm(custLoc.lat, custLoc.lng, routeMap.origin.lat, routeMap.origin.lng) : null;
          const distToDest = custLoc ? calcDistanceKm(custLoc.lat, custLoc.lng, routeMap.destination.lat, routeMap.destination.lng) : null;
          return `
        <div class="may-card p-4 mb-4">
          <div class="flex items-start justify-between gap-2 mb-2.5">
            <div>
              <div class="flex flex-wrap items-center gap-1.5 mb-1">
                <span class="text-[10px] font-bold uppercase tracking-wider text-[#0066E6]">BẢN ĐỒ HÀNH TRÌNH XE DI CHUYỂN</span>
                <span class="px-2 py-0.5 rounded-md bg-slate-900 text-white text-[9px] font-bold"><i class="fa-solid fa-lock mr-1"></i>Tuyến cố định · Không đổi đường</span>
              </div>
              <h2 class="font-extrabold text-base text-slate-900">${escapeOrderHtml(routeMap.origin?.name || '')} → ${escapeOrderHtml(routeMap.destination?.name || '')}</h2>
              <div class="text-xs text-slate-500 mt-0.5">${routeMap.distanceKm || 350} km · Dự kiến ${escapeOrderHtml(routeMap.estimatedDuration || '6 giờ')}${totalDelay > 0 ? ` (+${totalDelay}p kẹt xe)` : ''} · ${escapeOrderHtml(b.departure?.vehicleName || 'Xe Mây Travel')}</div>
            </div>
          </div>

          <!-- Vị trí khách hàng & Điểm kết thúc -->
          <div class="rounded-2xl p-3 bg-slate-50 border border-slate-200/80 mb-3 text-xs space-y-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="font-bold text-slate-800 flex items-center gap-1.5">
                <span class="w-2.5 h-2.5 rounded-full bg-[#0066E6] inline-block animate-pulse"></span>
                <span>${custLoc ? escapeOrderHtml(custLoc.label) : 'Chưa bật định vị vị trí của bạn'}</span>
              </div>
              <div class="flex items-center gap-1.5">
                <button type="button" onclick="requestCustomerMapLocation(false)" class="px-2.5 py-1 rounded-lg bg-[#0066E6] text-white text-[11px] font-bold hover:bg-[#0052BD]">
                  <i class="fa-solid fa-location-crosshairs mr-1"></i>Vị trí của tôi
                </button>
                <button type="button" onclick="useDemoCustomerLocation()" class="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 text-[11px] font-semibold">
                  Vị trí mẫu
                </button>
              </div>
            </div>
            ${custLoc ? `
              <div class="grid grid-cols-2 gap-2 pt-1 border-t border-slate-200/70 text-[11px]">
                <div><span class="text-slate-500">Tới điểm đón:</span> <strong class="text-slate-900">${distToOrigin} km</strong></div>
                <div><span class="text-slate-500">Tới điểm kết thúc:</span> <strong class="text-rose-600">${distToDest} km</strong></div>
              </div>
            ` : `<div class="text-[11px] text-slate-500">${escapeOrderHtml(state.customerLocationStatus || 'Bấm "Vị trí của tôi" để hiển thị vị trí hiện tại của bạn cùng điểm đến trên bản đồ.')}</div>`}
          </div>

          <!-- Chú thích 3 màu giao thông -->
          <div class="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-slate-700 mb-2.5 px-1">
            <span class="inline-flex items-center gap-1.5"><span class="w-3.5 h-1.5 rounded-full bg-[#16A34A] inline-block"></span>Xanh: Không kẹt xe</span>
            <span class="inline-flex items-center gap-1.5"><span class="w-3.5 h-1.5 rounded-full bg-[#F59E0B] inline-block"></span>Vàng: Có thể kẹt xe</span>
            <span class="inline-flex items-center gap-1.5"><span class="w-3.5 h-1.5 rounded-full bg-[#EF4444] inline-block"></span>Đỏ: Kẹt xe</span>
          </div>

          <!-- Interactive Map Container + Zoom Controls -->
          <div class="relative isolate z-0 rounded-2xl overflow-hidden border border-slate-200 mb-3 bg-sky-50">
            <div id="order-route-map" class="w-full h-72"></div>
            <div class="absolute top-3 right-3 z-[400] flex flex-col gap-1.5">
              <button onclick="zoomOrderMap(1)" title="Phóng to bản đồ" class="w-9 h-9 rounded-xl bg-white/95 hover:bg-white text-slate-800 font-extrabold text-base shadow border border-slate-200 flex items-center justify-center">+</button>
              <button onclick="zoomOrderMap(-1)" title="Thu nhỏ bản đồ" class="w-9 h-9 rounded-xl bg-white/95 hover:bg-white text-slate-800 font-extrabold text-base shadow border border-slate-200 flex items-center justify-center">−</button>
              <button onclick="fitOrderMapRoute()" title="Xem toàn tuyến" class="w-9 h-9 rounded-xl bg-white/95 hover:bg-white text-[#0066E6] text-xs shadow border border-slate-200 flex items-center justify-center"><i class="fa-solid fa-expand"></i></button>
            </div>
            <div class="absolute bottom-2.5 left-2.5 z-[400] bg-white/95 backdrop-blur-sm px-2.5 py-1 rounded-lg shadow text-[10px] font-semibold text-slate-700 border border-slate-200">
              ${isTourBus
                ? '<i class="fa-solid fa-route text-[#0066E6] mr-1"></i> Tuyến cố định (Xe du lịch): Không ghé trạm'
                : '<i class="fa-solid fa-hand-pointer text-[#0066E6] mr-1"></i> Tuyến cố định · Bấm đoạn đường hoặc trạm để xem'}
            </div>
          </div>

          <!-- Tình trạng giao thông từng đoạn trên tuyến đường cố định -->
          <div class="mb-3">
            <div class="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">GIAO THÔNG TRÊN TUYẾN ĐƯỜNG CHỈ ĐỊNH</div>
            <div class="space-y-1.5">
              ${trafficSegs.map(seg => {
                const st = getTrafficSegmentStyle(seg.status);
                return `
                  <button type="button" onclick="focusTrafficSegment('${seg.id}')" class="w-full text-left p-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200/70 flex items-center justify-between gap-2 text-xs transition">
                    <div class="flex items-center gap-2 min-w-0">
                      <span class="w-2.5 h-2.5 rounded-full flex-shrink-0" style="background:${st.color};"></span>
                      <span class="font-semibold text-slate-800 truncate">${escapeOrderHtml(seg.name)}</span>
                    </div>
                    <span class="px-2 py-0.5 rounded-lg text-[10px] font-bold whitespace-nowrap ${st.badgeClass}">
                      ${st.label}${seg.delayMinutes > 0 ? ` (+${seg.delayMinutes}p)` : ` · ${seg.speedKmh || 80}km/h`}
                    </span>
                  </button>
                `;
              }).join('')}
            </div>
          </div>

          ${isTourBus ? `
            <div class="rounded-2xl p-3.5 bg-[#F4F8FF] border border-sky-100 text-xs space-y-1.5">
              <div class="font-bold text-[#0066E6] text-[10px] uppercase tracking-wider"><i class="fa-solid fa-van-shuttle mr-1"></i>TUYẾN XE DU LỊCH CHẠY THẲNG (KHÔNG GHÉ TRẠM)</div>
              <div class="flex justify-between gap-2"><span class="text-slate-500">Điểm đi</span><strong class="text-slate-900 text-right">${escapeOrderHtml(b.departure?.stationName || routeMap.origin?.name || '')}</strong></div>
              <div class="flex justify-between gap-2"><span class="text-slate-500">Điểm kết thúc</span><strong class="text-slate-900 text-right">${escapeOrderHtml(b.departure?.dropoffStation || routeMap.destination?.name || '')}</strong></div>
              <div class="flex justify-between gap-2"><span class="text-slate-500">Dự đoán thời gian đến</span><strong class="text-emerald-700 text-right">${escapeOrderHtml(b.departure?.estimatedArrivalTime || '13:30')}</strong></div>
            </div>
          ` : `
            <!-- Quick Stop Selector Chips -->
            ${stops.length > 0 ? `
              <div class="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">CÁC TRẠM DỪNG CHÂN TRÊN TUYẾN (${stops.length})</div>
              <div class="flex flex-wrap gap-2">
                ${stops.map((st, idx) => `
                  <button id="stop-chip-${st.id}" onclick="selectRouteStop('${st.id}')" class="route-stop-chip px-3 py-1.5 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 ${activeStop && activeStop.id === st.id ? 'bg-[#0066E6] text-white shadow-sm' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}">
                    <i class="fa-solid fa-mug-hot text-[11px]"></i> ${idx + 1}. ${escapeOrderHtml(st.shortName || st.name)} · ${escapeOrderHtml(st.stopTime || '')}
                  </button>
                `).join('')}
              </div>
            ` : ''}
          `}
        </div>`;
        })()}

        ${!isTourBus ? `
          <!-- Stop Detail Card (Lịch sử hình thành, Đặc sản, Mặt hàng bán chạy) -->
          <div id="route-stop-detail-card" class="mb-4">
            ${activeStop ? renderRouteStopDetailHTML(activeStop) : ''}
          </div>
        ` : ''}

        <!-- Day-by-Day Itinerary + External Google Maps Link -->
        <div class="may-card p-4 mb-6">
          <div class="flex items-center justify-between mb-3">
            <div class="text-[11px] font-bold text-slate-400 uppercase tracking-wider">LỊCH TRÌNH CHUYẾN ĐI</div>
            <a href="https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(routeMap.origin?.name || '')}&destination=${encodeURIComponent(routeMap.destination?.name || '')}&travelmode=driving" target="_blank" rel="noopener" class="text-xs font-bold text-[#0066E6] hover:underline">
              <i class="fa-solid fa-diamond-turn-right mr-1"></i>Mở Google Maps
            </a>
          </div>
          <div class="space-y-3">
            ${(b.tour?.itinerary || []).map((item, idx) => `
              <div class="flex items-start gap-3">
                <span class="w-7 h-7 rounded-lg bg-[#EAF2FE] text-[#0066E6] font-bold text-xs flex items-center justify-center flex-shrink-0">0${item.day || (idx + 1)}</span>
                <div>
                  <div class="font-bold text-xs text-slate-900">${escapeOrderHtml(item.title)}</div>
                  <div class="text-[11px] text-slate-500">${escapeOrderHtml(item.subtitle || '')}</div>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      `}
    `;

    startOrderCountdowns([b]);
    if (state.orderDetailTab === 'map') {
      initOrderRouteMap(b);
    }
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
      const u = state.user;
      const initials = (u.fullName || 'K').trim().split(/\s+/).slice(-2).map(w => w[0]?.toUpperCase() || '').join('');
      const previewAvatar = state.profileAvatarDraft !== null ? state.profileAvatarDraft : (u.avatarUrl || '');

      root.innerHTML = `
        <div class="flex items-center justify-between mb-4">
          <h1 class="text-2xl font-extrabold text-slate-900">Tài khoản của tôi</h1>
          ${!state.editingProfile ? `
            <button onclick="startEditCustomerProfile()" class="px-3 py-1.5 rounded-xl bg-[#EAF2FE] text-[#0066E6] text-xs font-bold hover:bg-sky-100 transition">
              <i class="fa-solid fa-pen-to-square mr-1"></i>Chỉnh sửa
            </button>
          ` : ''}
        </div>

        ${state.profileNotice ? `
          <div class="mb-3 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center justify-between gap-2">
            <span><i class="fa-solid fa-circle-check mr-1.5"></i>${escapeOrderHtml(state.profileNotice)}</span>
            <button onclick="state.profileNotice=''; renderCustomerScreen()" class="font-bold">✕</button>
          </div>
        ` : ''}

        ${!state.editingProfile ? `
          <div class="may-card p-5 mb-4">
            <div class="flex items-center gap-4 mb-4">
              <div class="w-16 h-16 rounded-full overflow-hidden bg-[#EAF2FE] text-[#0066E6] font-extrabold text-xl flex items-center justify-center flex-shrink-0 border border-sky-200">
                ${u.avatarUrl
                  ? `<img src="${escapeOrderHtml(u.avatarUrl)}" alt="Ảnh đại diện" class="w-full h-full object-cover">`
                  : `<span>${escapeOrderHtml(initials)}</span>`}
              </div>
              <div class="min-w-0">
                <div class="font-bold text-lg text-slate-900 truncate">${escapeOrderHtml(u.fullName)}</div>
                <div class="text-xs text-slate-500 truncate mb-1.5">${escapeOrderHtml(u.email)}</div>
                <span class="text-[10px] font-bold bg-[#EAF2FE] text-[#0066E6] px-2.5 py-0.5 rounded-lg">${escapeOrderHtml(u.role)}</span>
              </div>
            </div>

            <div class="space-y-2 pt-3 border-t border-slate-100 text-xs">
              <div class="flex justify-between gap-2"><span class="text-slate-500">Số điện thoại</span><strong class="text-slate-900">${escapeOrderHtml(u.phone || 'Chưa cập nhật')}</strong></div>
              <div class="flex justify-between gap-2"><span class="text-slate-500">Địa chỉ</span><strong class="text-slate-900 text-right">${escapeOrderHtml(u.address || 'Chưa cập nhật')}</strong></div>
              <div class="flex justify-between gap-2"><span class="text-slate-500">Ngày sinh</span><strong class="text-slate-900">${escapeOrderHtml(u.dateOfBirth || 'Chưa cập nhật')}</strong></div>
              <div class="flex justify-between gap-2"><span class="text-slate-500">Giới tính</span><strong class="text-slate-900">${escapeOrderHtml(u.gender || 'Chưa cập nhật')}</strong></div>
            </div>
          </div>

          <button onclick="startEditCustomerProfile()" class="may-btn-dark w-full py-3 text-sm mb-2.5">
            <i class="fa-solid fa-user-pen mr-1.5"></i>Chỉnh sửa thông tin &amp; ảnh đại diện
          </button>
          <button onclick="logoutCustomer()" class="w-full py-3 rounded-xl bg-rose-50 text-rose-600 font-semibold text-sm mb-4">Đăng xuất</button>
        ` : `
          <div class="may-card p-5 mb-4 space-y-3.5 text-xs">
            <div class="flex items-center gap-4 pb-3 border-b border-slate-100">
              <div id="prof-avatar-preview" class="w-16 h-16 rounded-full overflow-hidden bg-[#EAF2FE] text-[#0066E6] font-extrabold text-xl flex items-center justify-center flex-shrink-0 border border-sky-200">
                ${previewAvatar
                  ? `<img src="${escapeOrderHtml(previewAvatar)}" alt="Ảnh đại diện" class="w-full h-full object-cover">`
                  : `<span>${escapeOrderHtml(initials)}</span>`}
              </div>
              <div class="flex-1 space-y-1.5">
                <label class="inline-block px-3 py-1.5 rounded-xl bg-[#EAF2FE] text-[#0066E6] font-bold cursor-pointer hover:bg-sky-100 transition">
                  <i class="fa-solid fa-camera mr-1"></i>Chọn ảnh từ máy
                  <input type="file" accept="image/*" onchange="handleCustomerAvatarFile(this)" class="hidden">
                </label>
                ${previewAvatar ? `<button type="button" onclick="clearCustomerAvatarDraft()" class="ml-2 text-rose-600 font-semibold hover:underline">Xoá ảnh</button>` : ''}
                <p class="text-[11px] text-slate-400">Hoặc dán link ảnh đại diện bên dưới</p>
              </div>
            </div>

            <div>
              <label class="font-semibold text-slate-600 block mb-1">Link ảnh đại diện (tuỳ chọn)</label>
              <input id="prof-avatar-url" type="text" value="${escapeOrderHtml(previewAvatar)}" oninput="state.profileAvatarDraft=this.value" placeholder="https://..." class="may-input">
            </div>
            <div>
              <label class="font-semibold text-slate-600 block mb-1">Họ và tên *</label>
              <input id="prof-name" type="text" value="${escapeOrderHtml(u.fullName)}" class="may-input">
            </div>
            <div>
              <label class="font-semibold text-slate-600 block mb-1">Số điện thoại *</label>
              <input id="prof-phone" type="text" value="${escapeOrderHtml(u.phone || '')}" placeholder="090..." class="may-input">
            </div>
            <div>
              <label class="font-semibold text-slate-600 block mb-1">Địa chỉ</label>
              <input id="prof-address" type="text" value="${escapeOrderHtml(u.address || '')}" placeholder="Số nhà, đường, quận/huyện, tỉnh/thành" class="may-input">
            </div>
            <div class="grid grid-cols-2 gap-2.5">
              <div>
                <label class="font-semibold text-slate-600 block mb-1">Ngày sinh</label>
                <input id="prof-dob" type="date" value="${escapeOrderHtml(u.dateOfBirth || '')}" class="may-input">
              </div>
              <div>
                <label class="font-semibold text-slate-600 block mb-1">Giới tính</label>
                <select id="prof-gender" class="may-input">
                  <option value="" ${!u.gender ? 'selected' : ''}>Chọn</option>
                  <option value="Nam" ${u.gender === 'Nam' ? 'selected' : ''}>Nam</option>
                  <option value="Nữ" ${u.gender === 'Nữ' ? 'selected' : ''}>Nữ</option>
                  <option value="Khác" ${u.gender === 'Khác' ? 'selected' : ''}>Khác</option>
                </select>
              </div>
            </div>

            <div class="flex gap-2 pt-2">
              <button onclick="cancelEditCustomerProfile()" class="flex-1 py-3 rounded-xl bg-slate-200 text-slate-800 font-bold">Huỷ</button>
              <button onclick="saveCustomerProfile()" class="flex-1 may-btn-dark py-3">Lưu thay đổi</button>
            </div>
          </div>
        `}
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
      <button onclick="quickLoginCustomerDemo()" class="w-full py-2.5 rounded-xl bg-[#EAF2FE] text-[#0066E6] text-xs font-semibold mb-3">Đăng nhập nhanh tài khoản khách mẫu (Minh Anh)</button>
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
  if (data.data) {
    state.bookingDraft.seatMapData = null;
    state.bookingDraft.selectedSeats = [];
    navigateCustomer('detail', data.data);
  }
}

function selectCustomerDeparture(depId) {
  state.selectedDeparture = state.selectedTour.departures.find(d => d.id === depId);
  state.bookingDraft.seatMapData = null;
  state.bookingDraft.selectedSeats = [];
  renderCustomerScreen();
}

function syncBookingDraftInputs() {
  const n = document.getElementById('bk-name');
  const p = document.getElementById('bk-phone');
  const e = document.getElementById('bk-email');
  const nt = document.getElementById('bk-notes');
  if (n) state.bookingDraft.contactName = n.value;
  if (p) state.bookingDraft.contactPhone = p.value;
  if (e) state.bookingDraft.contactEmail = e.value;
  if (nt) state.bookingDraft.notes = nt.value;
}

function selectBookingVehicleType(vType) {
  syncBookingDraftInputs();
  state.bookingDraft.vehicleType = vType;
  state.bookingDraft.seatMapData = null;
  state.bookingDraft.selectedSeats = [];
  renderCustomerScreen();
}

function toggleBookingSeat(seat) {
  syncBookingDraftInputs();
  const totalGuests = state.bookingDraft.adults + state.bookingDraft.children;
  const list = [...(state.bookingDraft.selectedSeats || [])];
  const idx = list.indexOf(seat);
  if (idx >= 0) {
    list.splice(idx, 1);
  } else {
    if (list.length >= totalGuests) {
      alert(`Bạn đang đặt cho ${totalGuests} khách, vui lòng bỏ chọn bớt ghế nếu muốn đổi sang ghế ${seat}.`);
      return;
    }
    list.push(seat);
  }
  state.bookingDraft.selectedSeats = list;
  renderCustomerScreen();
}

function adjustGuests(type, delta) {
  syncBookingDraftInputs();
  if (type === 'adults') {
    state.bookingDraft.adults = Math.max(1, state.bookingDraft.adults + delta);
  } else {
    state.bookingDraft.children = Math.max(0, state.bookingDraft.children + delta);
  }
  const totalGuests = state.bookingDraft.adults + state.bookingDraft.children;
  if ((state.bookingDraft.selectedSeats || []).length > totalGuests) {
    state.bookingDraft.selectedSeats = state.bookingDraft.selectedSeats.slice(0, totalGuests);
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

  syncBookingDraftInputs();
  const totalGuests = state.bookingDraft.adults + state.bookingDraft.children;
  if ((state.bookingDraft.selectedSeats || []).length !== totalGuests) {
    alert(`Vui lòng tích chọn đủ ${totalGuests} ghế trên sơ đồ xe trước khi tiếp tục thanh toán.`);
    return;
  }

  const res = await apiFetch('/api/bookings/hold', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      departure_id: state.selectedDeparture.id,
      adults_count: state.bookingDraft.adults,
      children_count: state.bookingDraft.children,
      selected_seats: state.bookingDraft.selectedSeats,
      vehicle_type: state.bookingDraft.vehicleType || 'COACH_SLEEPER',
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
    state.bookingDraft.seatMapData = null;
    refreshOrderNotificationBadge();
    navigateCustomer('payment');
  } else {
    alert(data.message || 'Không thể giữ chỗ');
    if (data.code === 'SEAT_ALREADY_TAKEN') {
      state.bookingDraft.seatMapData = null;
      renderCustomerScreen();
    }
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
    refreshOrderNotificationBadge();
    navigateCustomer('success');
  }
}

function escapeOrderHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getOrderStatusMeta(status) {
  const map = {
    PENDING_HOLD: {
      label: 'CHỜ THANH TOÁN CỌC',
      textClass: 'text-amber-700',
      badgeClass: 'bg-amber-100 text-amber-800'
    },
    DEPOSITED: {
      label: 'ĐÃ CỌC 30% · ĐÃ XÁC NHẬN',
      textClass: 'text-emerald-700',
      badgeClass: 'bg-emerald-100 text-emerald-800'
    },
    PAID_FULL: {
      label: 'ĐÃ THANH TOÁN ĐỦ 100%',
      textClass: 'text-[#0066E6]',
      badgeClass: 'bg-[#EAF2FE] text-[#0066E6]'
    },
    CANCELLED: {
      label: 'ĐÃ HUỶ ĐƠN',
      textClass: 'text-rose-600',
      badgeClass: 'bg-rose-100 text-rose-700'
    },
    HOLD_EXPIRED: {
      label: 'HẾT HẠN GIỮ CHỖ',
      textClass: 'text-slate-500',
      badgeClass: 'bg-slate-200 text-slate-700'
    },
    REFUNDED: {
      label: 'ĐÃ HOÀN TIỀN',
      textClass: 'text-purple-700',
      badgeClass: 'bg-purple-100 text-purple-800'
    }
  };
  return map[status] || { label: status, textClass: 'text-slate-600', badgeClass: 'bg-slate-100 text-slate-700' };
}

function renderOrderCardHTML(b) {
  const meta = getOrderStatusMeta(b.status);
  const totalGuests = (b.adultsCount || 0) + (b.childrenCount || 0);
  const depRange = b.departure ? fmtRange(b.departure.departureDate, b.departure.returnDate) : '';
  const seatLabel = (b.seatNumbers && b.seatNumbers.length > 0) ? ` · Ghế ${b.seatNumbers.join(', ')}` : '';

  let summaryBlock = '';
  if (b.status === 'PENDING_HOLD') {
    summaryBlock = `
      <div class="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 mb-3 flex items-center justify-between text-xs">
        <span class="text-amber-900 font-semibold">Cần cọc 30%: <strong>${fmtVND(b.depositAmount)}</strong></span>
        <span class="font-mono font-bold text-amber-800" id="order-hold-timer-${b.id}">--:--</span>
      </div>
    `;
  } else if (b.status === 'DEPOSITED') {
    summaryBlock = `
      <div class="mb-3">
        <div class="text-sm font-bold text-[#0066E6] mb-0.5">Đã cọc ${fmtVND(b.depositAmount)} / ${fmtVND(b.totalAmount)}</div>
        <div class="text-xs text-slate-500">Còn lại ${fmtVND(b.remainingAmount)} · Hạn thanh toán trước ${b.departure ? fmtDate(b.departure.bookingDeadline) : ''}</div>
      </div>
    `;
  } else if (b.status === 'PAID_FULL') {
    summaryBlock = `
      <div class="mb-3">
        <div class="text-sm font-bold text-emerald-700 mb-0.5">Đã thanh toán đủ ${fmtVND(b.totalAmount)}</div>
        <div class="text-xs text-slate-500">${b.guide ? `HDV: ${escapeOrderHtml(b.guide.fullName)} · ${escapeOrderHtml(b.guide.phone)}` : 'Sẵn sàng khởi hành · Đã xuất vé điện tử'}</div>
      </div>
    `;
  } else {
    summaryBlock = `
      <div class="mb-3 text-xs text-slate-500">
        Tổng giá trị đơn: <strong class="text-slate-700">${fmtVND(b.totalAmount)}</strong> · ${b.status === 'HOLD_EXPIRED' ? 'Quá thời hạn giữ chỗ 15 phút' : b.status === 'REFUNDED' ? 'Đã xử lý hoàn tiền' : 'Đơn đã được huỷ'}
      </div>
    `;
  }

  return `
    <div class="may-card overflow-hidden">
      ${b.tour?.featuredImage ? `
        <div onclick="openOrderDetail('${b.id}')" class="relative h-36 cursor-pointer">
          <img src="${b.tour.featuredImage}" class="w-full h-full object-cover">
          <span class="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider ${meta.badgeClass}">${meta.label}</span>
          <span class="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold bg-slate-900/75 text-white">${escapeOrderHtml(b.bookingCode)}</span>
        </div>
      ` : ''}
      <div class="p-4">
        ${!b.tour?.featuredImage ? `<div class="text-[11px] font-bold uppercase tracking-wider mb-1 ${meta.textClass}">${meta.label}</div>` : ''}
        <h3 onclick="openOrderDetail('${b.id}')" class="font-bold text-base text-slate-900 mb-1 cursor-pointer hover:text-[#0066E6] transition">${escapeOrderHtml(b.tour?.name || 'Tour du lịch')}</h3>
        <div class="text-xs text-slate-500 mb-1">${escapeOrderHtml(b.bookingCode)} · ${depRange} · ${totalGuests} khách${escapeOrderHtml(seatLabel)}</div>
        ${b.departure?.vehicleName ? `<div class="text-[11px] text-slate-600 mb-2.5"><i class="fa-solid fa-bus text-[#0066E6] mr-1"></i> ${escapeOrderHtml(b.departure.vehicleName)} · Xuất phát ${escapeOrderHtml(b.departure.departureTime || '08:00')}</div>` : '<div class="mb-2"></div>'}
        ${summaryBlock}
        <div class="flex gap-2">
          <button onclick="openOrderDetail('${b.id}', 'ticket')" class="flex-1 py-2.5 rounded-xl bg-slate-200/80 hover:bg-slate-300 text-slate-800 text-xs font-semibold transition">Chi tiết vé</button>
          <button onclick="openOrderDetail('${b.id}', 'map')" class="px-3 py-2.5 rounded-xl bg-[#EAF2FE] text-[#0066E6] text-xs font-semibold" title="Xem bản đồ &amp; trạm dừng"><i class="fa-solid fa-map-location-dot mr-1"></i>Bản đồ</button>
          ${b.status === 'PENDING_HOLD' ? `<button onclick="openOrderPayModal('${b.id}', 'DEPOSIT')" class="px-3 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold">Cọc</button>` : ''}
          ${b.status === 'DEPOSITED' ? `<button onclick="openOrderPayModal('${b.id}', 'REMAINING')" class="px-3 py-2.5 rounded-xl bg-[#0066E6] text-white text-xs font-semibold">Trả nốt</button>` : ''}
          ${(b.status === 'DEPOSITED' || b.status === 'PENDING_HOLD') ? `<button onclick="openOrderCancelModal('${b.id}')" class="px-2.5 py-2.5 rounded-xl bg-rose-50 text-rose-600 text-xs font-semibold">Huỷ</button>` : ''}
        </div>
      </div>
    </div>
  `;
}

function clearOrderTimers() {
  (state.orderTimerIntervals || []).forEach(id => clearInterval(id));
  state.orderTimerIntervals = [];
}

function startOrderCountdowns(bookings) {
  clearOrderTimers();
  (bookings || []).forEach(b => {
    if (b.status !== 'PENDING_HOLD' || !b.holdExpiresAt) return;
    const elId = `order-hold-timer-${b.id}`;
    const expMs = new Date(b.holdExpiresAt).getTime();
    const tick = () => {
      const el = document.getElementById(elId);
      if (!el) return;
      const diff = Math.max(0, Math.floor((expMs - Date.now()) / 1000));
      el.innerText = diff > 0
        ? `${String(Math.floor(diff / 60)).padStart(2, '0')}:${String(diff % 60).padStart(2, '0')}`
        : 'Hết hạn';
    };
    tick();
    state.orderTimerIntervals.push(setInterval(tick, 1000));
  });
}

let ordersSearchTimer = null;
function handleOrdersSearch(val) {
  state.ordersSearch = val;
  clearTimeout(ordersSearchTimer);
  ordersSearchTimer = setTimeout(() => {
    renderCustomerScreen();
    const input = document.getElementById('orders-search-input');
    if (input) {
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
    }
  }, 180);
}

function updateOrdersBadge(notifications) {
  const badge = document.getElementById('cnav-orders-badge');
  if (!badge) return;
  const unread = (notifications || []).filter(n => !n.read).length;
  if (unread > 0) {
    badge.innerText = unread > 9 ? '9+' : String(unread);
    badge.classList.remove('hidden');
  } else {
    badge.classList.add('hidden');
  }
}

async function refreshOrderNotificationBadge() {
  if (!state.authToken) {
    updateOrdersBadge([]);
    return;
  }
  try {
    const res = await apiFetch('/api/bookings');
    if (res.ok) {
      const data = await res.json();
      state.orderNotifications = data.notifications || [];
      updateOrdersBadge(state.orderNotifications);
    }
  } catch {}
}

async function markAllOrderNotificationsRead(bookingCode = null) {
  const res = await apiFetch('/api/notifications/read', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(bookingCode ? { booking_code: bookingCode } : {})
  });
  if (res.ok) {
    state.orderNotifications = (state.orderNotifications || []).map(n =>
      !bookingCode || n.bookingCode === bookingCode ? { ...n, read: true } : n
    );
    updateOrdersBadge(state.orderNotifications);
    if (state.customerScreen === 'orders') renderCustomerScreen();
  }
}

function openOrderDetail(bookingId, initialTab = 'ticket', bookingCode = null) {
  if (bookingCode) {
    markAllOrderNotificationsRead(bookingCode);
  }
  const found = (state.ordersList || []).find(b => b.id === bookingId || b.bookingCode === bookingId) || { id: bookingId };
  navigateCustomer('order_detail', { ...found, _initialTab: initialTab });
}

function switchOrderDetailTab(tab) {
  state.orderDetailTab = tab;
  renderCustomerScreen();
}

function getFallbackRouteMap(b) {
  const dest = b.tour?.destination || 'Điểm đến';
  return {
    origin: { name: b.departure?.stationName || `Bến xe ${b.tour?.departureCity || 'TP.HCM'}`, lat: 10.8794, lng: 106.8143 },
    destination: { name: b.departure?.dropoffStation || `Trung tâm ${dest}`, lat: 12.2388, lng: 109.1967 },
    distanceKm: 380,
    estimatedDuration: '6 giờ 30 phút',
    polyline: [[10.8794, 106.8143], [10.7850, 107.0150], [12.2388, 109.1967]],
    stops: [
      {
        id: 'stop-default-longthanh',
        name: 'Trạm dừng chân Bò Sữa Long Thành',
        shortName: 'Trạm Bò Long Thành',
        lat: 10.7850,
        lng: 107.0150,
        stopTime: '07:30 – 07:50',
        durationMinutes: 20,
        kmFromStart: 38,
        history: 'Trạm dừng chân nổi tiếng từ những năm 1990 gắn liền với nông trường bò sữa Long Thành trên tuyến cao tốc xuất phát từ TP.HCM.',
        specialties: ['Sữa bò tươi thanh trùng Long Thành', 'Bánh sữa bò non', 'Yaourt phô mai'],
        bestSellers: [
          { name: 'Lốc 6 chai Sữa bò tươi Long Thành 500ml', price: 110000, sold: '1.200+ lượt/ngày' }
        ]
      }
    ]
  };
}

function renderRouteStopDetailHTML(stop) {
  if (!stop) return '';
  return `
    <div class="may-card overflow-hidden border-sky-200">
      ${stop.image ? `<img src="${stop.image}" class="w-full h-36 object-cover">` : ''}
      <div class="p-4 text-xs space-y-3">
        <div class="flex items-start justify-between gap-2">
          <div>
            <span class="inline-block px-2 py-0.5 rounded-md bg-[#EAF2FE] text-[#0066E6] font-bold text-[10px] uppercase mb-1">
              TRẠM DỪNG CHÂN · KM ${stop.kmFromStart || 40}
            </span>
            <h3 class="text-base font-extrabold text-slate-900">${escapeOrderHtml(stop.name)}</h3>
          </div>
          <span class="px-2.5 py-1 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 font-bold whitespace-nowrap">
            ${escapeOrderHtml(stop.stopTime || '20 phút')}
          </span>
        </div>

        <div class="bg-slate-50 rounded-xl p-3">
          <div class="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1"><i class="fa-solid fa-landmark mr-1"></i>LỊCH SỬ HÌNH THÀNH TRẠM</div>
          <p class="text-slate-700 leading-relaxed">${escapeOrderHtml(stop.history || '')}</p>
        </div>

        <div>
          <div class="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5"><i class="fa-solid fa-utensils mr-1"></i>ĐẶC SẢN TRẠM</div>
          <div class="flex flex-wrap gap-1.5">
            ${(stop.specialties || []).map(sp => `
              <span class="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 font-semibold border border-emerald-200/70">${escapeOrderHtml(sp)}</span>
            `).join('')}
          </div>
        </div>

        <div>
          <div class="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5"><i class="fa-solid fa-fire text-rose-500 mr-1"></i>MẶT HÀNG BÁN CHẠY TẠI TRẠM</div>
          <div class="space-y-1.5">
            ${(stop.bestSellers || []).map(item => `
              <div class="flex items-center justify-between bg-slate-50 rounded-xl px-3 py-2">
                <div>
                  <div class="font-bold text-slate-800">${escapeOrderHtml(item.name)}</div>
                  <div class="text-[10px] text-slate-500">${escapeOrderHtml(item.sold || 'Phổ biến')}</div>
                </div>
                <strong class="text-[#0066E6] whitespace-nowrap ml-2">${fmtVND(item.price)}</strong>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    </div>
  `;
}

function destroyOrderMap() {
  if (state.orderMapInstance && typeof state.orderMapInstance.remove === 'function') {
    try { state.orderMapInstance.remove(); } catch {}
  }
  state.orderMapInstance = null;
  state.orderMapMarkers = {};
  state.customerLocationMarker = null;
  state.customerGuideLine = null;
}

function getTrafficSegmentStyle(status) {
  if (status === 'JAM') {
    return { color: '#EF4444', label: 'Kẹt xe', badgeClass: 'bg-rose-100 text-rose-800' };
  }
  if (status === 'MODERATE') {
    return { color: '#F59E0B', label: 'Có thể kẹt xe', badgeClass: 'bg-amber-100 text-amber-800' };
  }
  return { color: '#16A34A', label: 'Không kẹt xe', badgeClass: 'bg-emerald-100 text-emerald-800' };
}

function getRouteTrafficSegments(b, routeMap) {
  if (Array.isArray(routeMap?.trafficSegments) && routeMap.trafficSegments.length > 0) {
    return routeMap.trafficSegments;
  }
  const pts = routeMap?.polyline || [
    [routeMap.origin.lat, routeMap.origin.lng],
    [routeMap.destination.lat, routeMap.destination.lng]
  ];
  if (pts.length >= 3) {
    const mid = Math.max(1, Math.floor(pts.length / 2));
    return [
      { id: 'seg-fb-1', name: 'Chặng đầu xuất phát', status: 'MODERATE', label: 'Có thể kẹt xe', speedKmh: 45, delayMinutes: 5, coords: pts.slice(0, mid + 1) },
      { id: 'seg-fb-2', name: 'Chặng chính tuyến cố định', status: 'CLEAR', label: 'Không kẹt xe', speedKmh: 85, delayMinutes: 0, coords: pts.slice(mid) }
    ];
  }
  const p0 = pts[0];
  const p1 = pts[pts.length - 1];
  const m1 = [(p0[0] * 2 + p1[0]) / 3, (p0[1] * 2 + p1[1]) / 3];
  const m2 = [(p0[0] + p1[0] * 2) / 3, (p0[1] + p1[1] * 2) / 3];
  return [
    { id: 'seg-fb-1', name: 'Chặng cửa ngõ đi', status: 'JAM', label: 'Kẹt xe', speedKmh: 28, delayMinutes: 10, coords: [p0, m1] },
    { id: 'seg-fb-2', name: 'Chặng cao tốc thông thoáng', status: 'CLEAR', label: 'Không kẹt xe', speedKmh: 85, delayMinutes: 0, coords: [m1, m2] },
    { id: 'seg-fb-3', name: 'Chặng vào điểm kết thúc', status: 'MODERATE', label: 'Có thể kẹt xe', speedKmh: 45, delayMinutes: 5, coords: [m2, p1] }
  ];
}

function calcDistanceKm(lat1, lng1, lat2, lng2) {
  const toRad = d => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function requestCustomerMapLocation(silent = false) {
  if (!navigator.geolocation) {
    state.customerLocationStatus = 'Trình duyệt không hỗ trợ GPS, bạn có thể bấm "Vị trí mẫu" để xem thử.';
    if (!silent) renderCustomerScreen();
    return;
  }
  state.customerLocationStatus = 'Đang xác định vị trí của bạn...';
  navigator.geolocation.getCurrentPosition(
    pos => {
      state.customerLocation = {
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        label: 'Vị trí hiện tại của bạn (GPS)',
        isLive: true
      };
      state.customerLocationStatus = '';
      if (state.customerScreen === 'order_detail' && state.orderDetailTab === 'map') {
        renderCustomerScreen();
      }
    },
    () => {
      state.customerLocationStatus = 'Không thể truy cập GPS (hãy cấp quyền vị trí hoặc bấm "Vị trí mẫu").';
      if (!silent) renderCustomerScreen();
    },
    { enableHighAccuracy: true, timeout: 6000 }
  );
}

function useDemoCustomerLocation() {
  const b = state.selectedOrder;
  const routeMap = b?.tour?.routeMap || (b ? getFallbackRouteMap(b) : null);
  const baseLat = routeMap?.origin?.lat ? routeMap.origin.lat - 0.08 : 10.7769;
  const baseLng = routeMap?.origin?.lng ? routeMap.origin.lng - 0.11 : 106.7009;
  state.customerLocation = {
    lat: Number(baseLat.toFixed(4)),
    lng: Number(baseLng.toFixed(4)),
    label: 'Vị trí của bạn (Trung tâm TP.HCM)',
    isLive: false
  };
  state.customerLocationStatus = '';
  renderCustomerScreen();
}

function focusTrafficSegment(segId) {
  const b = state.selectedOrder;
  if (!b) return;
  const routeMap = b.tour?.routeMap || getFallbackRouteMap(b);
  const seg = getRouteTrafficSegments(b, routeMap).find(s => s.id === segId);
  if (!seg || !seg.coords?.length) return;
  if (state.orderMapInstance && typeof window.L !== 'undefined') {
    const bounds = L.latLngBounds(seg.coords);
    state.orderMapInstance.fitBounds(bounds, { padding: [45, 45] });
  }
}

function initOrderRouteMap(b) {
  const container = document.getElementById('order-route-map');
  if (!container) return;
  const isTourBus = b.vehicleType === 'TOUR_BUS' || b.vehicleInfo?.hasRestStops === false || b.departure?.hasRestStops === false;
  const routeMap = b.tour?.routeMap || getFallbackRouteMap(b);
  const stops = isTourBus ? [] : (routeMap.stops || []);
  const trafficSegments = getRouteTrafficSegments(b, routeMap);
  const polylinePts = routeMap.polyline && routeMap.polyline.length >= 2
    ? routeMap.polyline
    : trafficSegments.flatMap(s => s.coords || []);

  if (!state.customerLocation && !state.customerLocationStatus) {
    requestCustomerMapLocation(true);
  }

  if (typeof window.L !== 'undefined') {
    destroyOrderMap();
    const map = L.map(container, { zoomControl: false, attributionControl: false });
    state.orderMapInstance = map;

    const osmLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18
    });
    let switchedFallback = false;
    osmLayer.on('tileerror', () => {
      if (!switchedFallback) {
        switchedFallback = true;
        renderSvgFallbackOrderMap(container, { ...routeMap, stops, polyline: polylinePts, trafficSegments });
      }
    });
    osmLayer.addTo(map);

    // Vẽ nền tuyến đường cố định của nhà xe + từng đoạn màu giao thông (Xanh / Vàng / Đỏ)
    const baseLine = L.polyline(polylinePts, {
      color: '#1E293B',
      weight: 8,
      opacity: 0.25
    }).addTo(map);

    trafficSegments.forEach(seg => {
      const st = getTrafficSegmentStyle(seg.status);
      const segLine = L.polyline(seg.coords, {
        color: st.color,
        weight: 5.5,
        opacity: 0.95
      }).addTo(map);
      segLine.bindPopup(
        `<div style="font-size:12px;"><strong>${escapeOrderHtml(seg.name)}</strong><br><span style="color:${st.color};font-weight:700;">${st.label}</span> · ~${seg.speedKmh || 80} km/h${seg.delayMinutes > 0 ? ` (+${seg.delayMinutes} phút)` : ''}</div>`
      );
    });

    const originIcon = L.divIcon({
      className: 'may-map-pin',
      html: `<div style="background:#047857;color:#fff;padding:4px 8px;border-radius:10px;font-size:10px;font-weight:700;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.25);border:2px solid #fff;">Đón: ${escapeOrderHtml(routeMap.origin.name.split('(')[0].trim())}</div>`,
      iconSize: [120, 24],
      iconAnchor: [60, 12]
    });
    L.marker([routeMap.origin.lat, routeMap.origin.lng], { icon: originIcon }).addTo(map);

    const destIcon = L.divIcon({
      className: 'may-map-pin',
      html: `<div style="background:#E11D48;color:#fff;padding:4px 8px;border-radius:10px;font-size:10px;font-weight:700;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.25);border:2px solid #fff;">Đến: ${escapeOrderHtml(routeMap.destination.name.split('(')[0].trim())}</div>`,
      iconSize: [120, 24],
      iconAnchor: [60, 12]
    });
    L.marker([routeMap.destination.lat, routeMap.destination.lng], { icon: destIcon }).addTo(map);

    if (state.customerLocation) {
      const cl = state.customerLocation;
      const userIcon = L.divIcon({
        className: 'may-user-pin',
        html: `<div style="background:#0066E6;color:#fff;padding:4px 9px;border-radius:999px;font-size:10px;font-weight:800;white-space:nowrap;box-shadow:0 0 0 4px rgba(0,102,230,0.28);border:2px solid #fff;">📍 Vị trí của bạn</div>`,
        iconSize: [110, 24],
        iconAnchor: [55, 12]
      });
      state.customerLocationMarker = L.marker([cl.lat, cl.lng], { icon: userIcon }).addTo(map);
      state.customerGuideLine = L.polyline(
        [[cl.lat, cl.lng], [routeMap.origin.lat, routeMap.origin.lng]],
        { color: '#0066E6', weight: 2.5, dashArray: '6, 6', opacity: 0.75 }
      ).addTo(map);
    }

    state.orderMapMarkers = {};
    stops.forEach(st => {
      const isSelected = st.id === state.selectedRouteStopId;
      const stopIcon = L.divIcon({
        className: 'may-stop-pin',
        html: `<div data-stop-id="${st.id}" style="cursor:pointer;background:${isSelected ? '#0066E6' : '#F59E0B'};color:#fff;padding:5px 9px;border-radius:999px;font-size:11px;font-weight:800;white-space:nowrap;box-shadow:0 3px 8px rgba(0,0,0,0.28);border:2px solid #fff;display:inline-flex;align-items:center;gap:4px;">☕ ${escapeOrderHtml(st.shortName || st.name)}</div>`,
        iconSize: [140, 28],
        iconAnchor: [70, 14]
      });
      const marker = L.marker([st.lat, st.lng], { icon: stopIcon }).addTo(map);
      marker.on('click', () => selectRouteStop(st.id));
      state.orderMapMarkers[st.id] = marker;
    });

    const allBounds = baseLine.getBounds();
    if (state.customerLocation) {
      allBounds.extend([state.customerLocation.lat, state.customerLocation.lng]);
    }
    map.fitBounds(allBounds, { padding: [36, 36] });
    state.orderMapBounds = allBounds;

    setTimeout(() => {
      if (state.orderMapInstance) {
        state.orderMapInstance.invalidateSize();
        state.orderMapInstance.fitBounds(allBounds, { padding: [36, 36] });
      }
    }, 180);
  } else {
    renderSvgFallbackOrderMap(container, { ...routeMap, stops, polyline: polylinePts, trafficSegments });
  }
}

function renderSvgFallbackOrderMap(container, routeMap) {
  const stops = routeMap.stops || [];
  const trafficSegments = routeMap.trafficSegments || [];
  const pts = routeMap.polyline || [];
  const extraPts = state.customerLocation ? [[state.customerLocation.lat, state.customerLocation.lng]] : [];
  const allPts = [...pts, ...extraPts];
  const lats = allPts.map(p => p[0]);
  const lngs = allPts.map(p => p[1]);
  const minLat = Math.min(...lats) - 0.15;
  const maxLat = Math.max(...lats) + 0.15;
  const minLng = Math.min(...lngs) - 0.25;
  const maxLng = Math.max(...lngs) + 0.25;
  const project = (lat, lng) => {
    const x = 35 + ((lng - minLng) / Math.max(0.01, maxLng - minLng)) * 330;
    const y = 215 - ((lat - minLat) / Math.max(0.01, maxLat - minLat)) * 175;
    return [Math.round(x), Math.round(y)];
  };
  const [ox, oy] = project(routeMap.origin.lat, routeMap.origin.lng);
  const [dx, dy] = project(routeMap.destination.lat, routeMap.destination.lng);
  const custSvg = state.customerLocation ? project(state.customerLocation.lat, state.customerLocation.lng) : null;

  container.innerHTML = `
    <div style="width:100%;height:100%;overflow:hidden;position:relative;background:linear-gradient(135deg,#E0F2FE 0%,#F0F9FF 60%,#ECFDF5 100%);">
      <svg viewBox="0 0 400 260" style="width:100%;height:100%;transform:scale(${state.orderMapSvgZoom || 1});transform-origin:center;transition:transform 0.2s ease;">
        ${trafficSegments.length > 0
          ? trafficSegments.map(seg => {
              const segPts = (seg.coords || []).map(p => project(p[0], p[1]).join(',')).join(' ');
              const st = getTrafficSegmentStyle(seg.status);
              return `<polyline points="${segPts}" fill="none" stroke="${st.color}" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round" />`;
            }).join('')
          : `<polyline points="${pts.map(p => project(p[0], p[1]).join(',')).join(' ')}" fill="none" stroke="#16A34A" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" />`
        }
        ${custSvg ? `
          <line x1="${custSvg[0]}" y1="${custSvg[1]}" x2="${ox}" y2="${oy}" stroke="#0066E6" stroke-width="2" stroke-dasharray="4,4" />
          <circle cx="${custSvg[0]}" cy="${custSvg[1]}" r="7" fill="#0066E6" stroke="#fff" stroke-width="2" />
          <text x="${custSvg[0]}" y="${custSvg[1] - 10}" font-size="9" font-weight="800" fill="#0052BD" text-anchor="middle">Vị trí của bạn</text>
        ` : ''}
        <circle cx="${ox}" cy="${oy}" r="7" fill="#047857" stroke="#fff" stroke-width="2" />
        <text x="${ox}" y="${oy - 10}" font-size="9" font-weight="700" fill="#065F46" text-anchor="middle">Xuất phát</text>
        <circle cx="${dx}" cy="${dy}" r="7" fill="#E11D48" stroke="#fff" stroke-width="2" />
        <text x="${dx}" y="${dy - 10}" font-size="9" font-weight="700" fill="#9F1239" text-anchor="middle">Điểm đến</text>
        ${stops.map(st => {
          const [sx, sy] = project(st.lat, st.lng);
          const sel = st.id === state.selectedRouteStopId;
          return `
            <g onclick="selectRouteStop('${st.id}')" style="cursor:pointer;">
              <circle cx="${sx}" cy="${sy}" r="9" fill="${sel ? '#0066E6' : '#F59E0B'}" stroke="#fff" stroke-width="2.5" />
              <text x="${sx}" y="${sy + 18}" font-size="9" font-weight="700" fill="#0F172A" text-anchor="middle">${escapeOrderHtml(st.shortName || st.name)}</text>
            </g>
          `;
        }).join('')}
      </svg>
    </div>
  `;
}

function zoomOrderMap(delta) {
  if (state.orderMapInstance) {
    if (delta > 0) state.orderMapInstance.zoomIn();
    else state.orderMapInstance.zoomOut();
    return;
  }
  state.orderMapSvgZoom = Math.min(2.4, Math.max(0.8, (state.orderMapSvgZoom || 1) + delta * 0.25));
  if (state.selectedOrder) {
    const container = document.getElementById('order-route-map');
    const b = state.selectedOrder;
    const isTourBus = b.vehicleType === 'TOUR_BUS' || b.vehicleInfo?.hasRestStops === false || b.departure?.hasRestStops === false;
    const rm = b.tour?.routeMap || getFallbackRouteMap(b);
    if (container) {
      renderSvgFallbackOrderMap(container, {
        ...rm,
        stops: isTourBus ? [] : (rm.stops || []),
        trafficSegments: getRouteTrafficSegments(b, rm)
      });
    }
  }
}

function fitOrderMapRoute() {
  if (state.orderMapInstance && state.orderMapBounds) {
    state.orderMapInstance.fitBounds(state.orderMapBounds, { padding: [36, 36] });
    return;
  }
  state.orderMapSvgZoom = 1;
  zoomOrderMap(0);
}

function selectRouteStop(stopId) {
  state.selectedRouteStopId = stopId;
  const b = state.selectedOrder;
  if (!b) return;
  const routeMap = b.tour?.routeMap || getFallbackRouteMap(b);
  const stop = (routeMap.stops || []).find(st => st.id === stopId);
  if (!stop) return;

  const card = document.getElementById('route-stop-detail-card');
  if (card) {
    card.innerHTML = renderRouteStopDetailHTML(stop);
  }
  document.querySelectorAll('.route-stop-chip').forEach(btn => {
    const active = btn.id === `stop-chip-${stopId}`;
    btn.className = `route-stop-chip px-3 py-1.5 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 ${active ? 'bg-[#0066E6] text-white shadow-sm' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`;
  });
  if (state.orderMapInstance) {
    state.orderMapInstance.setView([stop.lat, stop.lng], Math.max(state.orderMapInstance.getZoom(), 11), { animate: true });
    Object.entries(state.orderMapMarkers || {}).forEach(([id, marker]) => {
      const sel = id === stopId;
      const st = (routeMap.stops || []).find(x => x.id === id);
      if (marker && st && typeof L !== 'undefined') {
        marker.setIcon(L.divIcon({
          className: 'may-stop-pin',
          html: `<div style="cursor:pointer;background:${sel ? '#0066E6' : '#F59E0B'};color:#fff;padding:5px 9px;border-radius:999px;font-size:11px;font-weight:800;white-space:nowrap;box-shadow:0 3px 8px rgba(0,0,0,0.28);border:2px solid #fff;display:inline-flex;align-items:center;gap:4px;">☕ ${escapeOrderHtml(st.shortName || st.name)}</div>`,
          iconSize: [140, 28],
          iconAnchor: [70, 14]
        }));
      }
    });
  } else {
    const container = document.getElementById('order-route-map');
    if (container) renderSvgFallbackOrderMap(container, routeMap);
  }
}

function showCustomerOrderModal(html) {
  const backdrop = document.getElementById('customer-order-modal-backdrop');
  const body = document.getElementById('customer-order-modal-body');
  if (!backdrop || !body) return;
  body.innerHTML = html;
  backdrop.classList.remove('hidden');
}

function closeCustomerOrderModal() {
  const backdrop = document.getElementById('customer-order-modal-backdrop');
  if (backdrop) backdrop.classList.add('hidden');
}

function findCachedOrder(bookingId) {
  if (state.selectedOrder && (state.selectedOrder.id === bookingId || state.selectedOrder.bookingCode === bookingId)) {
    return state.selectedOrder;
  }
  return (state.ordersList || []).find(b => b.id === bookingId || b.bookingCode === bookingId);
}

function openOrderPayModal(bookingId, paymentType) {
  const b = findCachedOrder(bookingId);
  if (!b) return;
  const amount = paymentType === 'DEPOSIT' ? b.depositAmount : b.remainingAmount;
  const title = paymentType === 'DEPOSIT' ? 'Thanh toán đặt cọc 30%' : 'Thanh toán phần còn lại (70%)';

  showCustomerOrderModal(`
    <h3 class="text-lg font-extrabold text-slate-900 mb-1">${title}</h3>
    <p class="text-xs text-slate-500 mb-4">${escapeOrderHtml(b.tour?.name || '')} · Mã đơn <strong class="font-mono">${escapeOrderHtml(b.bookingCode)}</strong></p>

    <div class="rounded-2xl p-4 mb-4 bg-[#EAF2FE] flex items-center justify-between">
      <span class="text-xs font-semibold text-slate-700">Số tiền thanh toán</span>
      <span class="text-xl font-extrabold text-[#0066E6]">${fmtVND(amount)}</span>
    </div>

    <div class="text-xs font-bold text-slate-700 mb-2">Chọn phương thức thanh toán</div>
    <div class="space-y-2 mb-4" id="order-pay-gateways">
      ${[
        ['PAYOS', 'Chuyển khoản ngân hàng (VietQR)', 'Quét mã VietQR, xác nhận tự động'],
        ['VNPAY', 'Thẻ ATM / VNPay QR', 'Thanh toán qua cổng VNPay'],
        ['MOMO', 'Ví MoMo', 'Xác nhận nhanh qua ví điện tử']
      ].map(([gw, name, desc]) => `
        <label class="may-card p-3 flex items-center justify-between cursor-pointer">
          <div>
            <div class="font-bold text-xs text-slate-900">${name}</div>
            <div class="text-[11px] text-slate-500">${desc}</div>
          </div>
          <input type="radio" name="order-pay-gw" value="${gw}" ${state.paymentGateway === gw ? 'checked' : ''} onchange="state.paymentGateway='${gw}'" class="accent-[#0066E6]">
        </label>
      `).join('')}
    </div>

    <button onclick="submitOrderPaymentModal('${b.bookingCode}', '${paymentType}', ${amount})" class="may-btn-dark w-full py-3.5 text-sm">
      Xác nhận thanh toán · ${fmtVND(amount)}
    </button>
    <p class="text-[11px] text-slate-400 text-center mt-2">Thanh toán bảo mật · Cập nhật trạng thái đơn tức thì</p>
  `);
}

async function submitOrderPaymentModal(bookingCode, paymentType, amount) {
  const res = await fetch('/api/payments/webhook', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-signature': 'demo_signature' },
    body: JSON.stringify({
      orderId: bookingCode,
      transactionId: `TXN-${paymentType}-${Date.now()}`,
      amount,
      paymentType,
      gateway: state.paymentGateway || 'PAYOS',
      status: 'PAID'
    })
  });
  const data = await res.json();
  closeCustomerOrderModal();
  if (data.status === 'success') {
    state.ordersTab = 'upcoming';
    state.orderNotice = paymentType === 'DEPOSIT'
      ? `Đã thanh toán cọc đơn ${bookingCode}! Vé điện tử đã sẵn sàng.`
      : `Đã hoàn tất thanh toán 100% đơn ${bookingCode}!`;
    await refreshOrderNotificationBadge();
    await renderCustomerScreen();
  } else {
    alert(data.message || 'Không thể xử lý thanh toán.');
  }
}

function openOrderCancelModal(bookingId) {
  const b = findCachedOrder(bookingId);
  if (!b) return;
  const rp = b.refundPreview || { refundAmount: 0, refundPercentage: 0, reason: 'Áp dụng theo chính sách BR-03 của Mây Travel.' };

  showCustomerOrderModal(`
    <h3 class="text-lg font-extrabold text-slate-900 mb-1">Xác nhận huỷ đơn đặt tour</h3>
    <p class="text-xs text-slate-500 mb-4">${escapeOrderHtml(b.tour?.name || '')} · Mã đơn <strong class="font-mono">${escapeOrderHtml(b.bookingCode)}</strong></p>

    <div class="rounded-2xl p-4 mb-4 border" style="background: #FFF8EB; border-color: #FDE68A;">
      <div class="text-[10px] font-bold text-amber-900 uppercase tracking-wider mb-1">CHI TIẾT HOÀN TIỀN THEO CHÍNH SÁCH BR-03</div>
      <p class="text-xs text-amber-950 mb-2">${escapeOrderHtml(rp.reason)}</p>
      <div class="flex items-center justify-between pt-2 border-t border-amber-200/70 text-xs">
        <span class="font-semibold text-amber-900">Số tiền được hoàn (${rp.refundPercentage}%)</span>
        <strong class="text-base text-amber-950">${fmtVND(rp.refundAmount)}</strong>
      </div>
    </div>

    <div class="flex gap-2">
      <button onclick="closeCustomerOrderModal()" class="flex-1 py-3 rounded-xl bg-slate-200 text-slate-800 text-xs font-bold">Giữ lại chuyến đi</button>
      <button onclick="confirmOrderCancelModal('${b.id}', '${escapeOrderHtml(b.bookingCode)}')" class="flex-1 py-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold">Xác nhận huỷ đơn</button>
    </div>
  `);
}

async function confirmOrderCancelModal(bookingId, bookingCode) {
  const res = await apiFetch(`/api/bookings/${bookingId}/cancel`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reason: 'CUSTOMER_CANCEL' })
  });
  const data = await res.json();
  closeCustomerOrderModal();
  if (data.status === 'success') {
    state.ordersTab = 'past';
    state.orderNotice = `Đã huỷ đơn ${bookingCode}. Hoàn lại: ${fmtVND(data.data.refund.refundAmount)} (${data.data.refund.refundPercentage}%).`;
    await refreshOrderNotificationBadge();
    await renderCustomerScreen();
  } else {
    alert(data.message || 'Không thể huỷ đơn đặt tour.');
  }
}

async function payRemainingBalance(bookingCode, remainingAmount) {
  const found = (state.ordersList || []).find(b => b.bookingCode === bookingCode);
  if (found) {
    openOrderPayModal(found.id, 'REMAINING');
    return;
  }
  await submitOrderPaymentModal(bookingCode, 'REMAINING', remainingAmount);
}

async function cancelCustomerBooking(id) {
  const found = findCachedOrder(id);
  if (found) {
    openOrderCancelModal(found.id);
    return;
  }
  await confirmOrderCancelModal(id, id);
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

async function quickLoginCustomerDemo() {
  document.getElementById('login-email').value = 'minhanh@email.com';
  document.getElementById('login-pass').value = 'customer123';
  await handleCustomerLogin();
}

function compressImageToDataUrl(file, maxSize = 256) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function startEditCustomerProfile() {
  state.editingProfile = true;
  state.profileAvatarDraft = state.user?.avatarUrl || '';
  state.profileNotice = '';
  renderCustomerScreen();
}

function cancelEditCustomerProfile() {
  state.editingProfile = false;
  state.profileAvatarDraft = null;
  renderCustomerScreen();
}

function clearCustomerAvatarDraft() {
  state.profileAvatarDraft = '';
  renderCustomerScreen();
}

async function handleCustomerAvatarFile(input) {
  const file = input.files?.[0];
  if (!file) return;
  try {
    const dataUrl = await compressImageToDataUrl(file, 256);
    state.profileAvatarDraft = dataUrl;
    const urlInput = document.getElementById('prof-avatar-url');
    if (urlInput) urlInput.value = dataUrl;
    const preview = document.getElementById('prof-avatar-preview');
    if (preview) {
      preview.innerHTML = `<img src="${dataUrl}" alt="Ảnh đại diện" class="w-full h-full object-cover">`;
    }
  } catch {
    alert('Không thể đọc file ảnh này, vui lòng thử ảnh khác.');
  }
}

async function saveCustomerProfile() {
  const fullName = document.getElementById('prof-name')?.value?.trim();
  const phone = document.getElementById('prof-phone')?.value?.trim();
  const address = document.getElementById('prof-address')?.value?.trim() || '';
  const dateOfBirth = document.getElementById('prof-dob')?.value || '';
  const gender = document.getElementById('prof-gender')?.value || '';
  const avatarUrl = (state.profileAvatarDraft !== null
    ? state.profileAvatarDraft
    : document.getElementById('prof-avatar-url')?.value || '').trim();

  if (!fullName || !phone) {
    alert('Vui lòng nhập đầy đủ Họ tên và Số điện thoại.');
    return;
  }

  const res = await apiFetch('/api/auth/profile', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fullName, phone, address, dateOfBirth, gender, avatarUrl })
  });
  const data = await res.json();
  if (res.ok && data.status === 'success') {
    state.user = data.data.user;
    localStorage.setItem('may_customer_user', JSON.stringify(state.user));
    state.bookingDraft.contactName = state.user.fullName;
    state.bookingDraft.contactPhone = state.user.phone || state.bookingDraft.contactPhone;
    state.editingProfile = false;
    state.profileAvatarDraft = null;
    state.profileNotice = 'Đã lưu thông tin cá nhân lên hệ thống!';
    renderCustomerScreen();
  } else {
    alert(data.message || 'Không thể cập nhật thông tin cá nhân.');
  }
}

async function refreshCustomerProfile() {
  if (!state.authToken) return;
  try {
    const res = await apiFetch('/api/auth/me');
    if (res.ok) {
      const data = await res.json();
      if (data.data?.user && data.data.user.role !== 'GUEST') {
        state.user = data.data.user;
        localStorage.setItem('may_customer_user', JSON.stringify(state.user));
      }
    }
  } catch {}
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
    refreshOrderNotificationBadge();
    navigateCustomer(nextScreen);
  } else {
    alert(data.message);
  }
}

function logoutCustomer() {
  state.user = null;
  state.authToken = null;
  state.orderNotifications = [];
  updateOrdersBadge([]);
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
    refreshOrderNotificationBadge();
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
// FLOATING MÂY AI SHEET (Page 21) + BEST VEHICLE TRIP CARDS
// =========================================================================
function formatAiChatText(raw = '') {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\n/g, '<br>');
}

function renderBestTripCardsHtml(bestTrips = [], fromFloating = false) {
  if (!Array.isArray(bestTrips) || bestTrips.length === 0) return '';
  return `
    <div class="mt-2.5 space-y-2.5">
      <div class="text-[10px] font-extrabold tracking-wider text-[#0066E6] uppercase flex items-center gap-1.5">
        <i class="fa-solid fa-bus"></i> ĐỀ XUẤT CHUYẾN XE TỐT NHẤT (CHẤM ĐIỂM TỰ ĐỘNG)
      </div>
      ${bestTrips.map(bt => {
        const seatsCsv = (bt.recommendedSeats || []).join(',');
        const trafficColor = bt.trafficSummary?.statusLevel === 'CLEAR'
          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
          : 'bg-amber-50 text-amber-700 border-amber-200';
        return `
          <div class="may-card overflow-hidden border ${bt.rank === 1 ? 'border-[#0066E6] ring-1 ring-[#0066E6]/30' : 'border-slate-200'}">
            <div class="px-3.5 py-2 ${bt.rank === 1 ? 'bg-[#08243E] text-white' : 'bg-slate-100 text-slate-800'} flex items-center justify-between text-[11px] font-bold">
              <span>#${bt.rank} · ${bt.badge || 'CHUYẾN XE TỐI ƯU'}</span>
              <span class="px-2 py-0.5 rounded-full ${bt.rank === 1 ? 'bg-emerald-500 text-white' : 'bg-white text-slate-800'}">${bt.matchScore}/100 điểm</span>
            </div>
            <div class="p-3.5 text-xs space-y-2">
              <div class="flex items-start justify-between gap-2">
                <div>
                  <div class="font-extrabold text-sm text-slate-900">${bt.tourName}</div>
                  <div class="text-slate-600 font-semibold mt-0.5"><i class="fa-solid fa-van-shuttle text-[#0066E6] mr-1"></i>${bt.vehicleName} <span class="text-slate-400">(${bt.vehicleCode})</span></div>
                </div>
                <div class="text-right flex-shrink-0">
                  <div class="font-extrabold text-sm text-[#0066E6]">${fmtVND(bt.adultPrice)}</div>
                  <div class="text-[10px] text-slate-400">/ hành khách</div>
                </div>
              </div>

              <div class="bg-slate-50 rounded-xl p-2.5 space-y-1 text-[11px] text-slate-700">
                <div><i class="fa-regular fa-calendar mr-1.5 text-slate-400"></i><strong>${fmtDate(bt.departureDate)}</strong> · Xuất phát <strong>${bt.departureTime}</strong> → Đến <strong>${bt.estimatedArrivalTime}</strong></div>
                <div><i class="fa-solid fa-location-dot mr-1.5 text-slate-400"></i>${bt.stationName} → ${bt.dropoffStation}</div>
                <div class="flex flex-wrap items-center gap-1.5 pt-1">
                  <span class="px-2 py-0.5 rounded-lg border text-[10px] font-semibold ${trafficColor}"><i class="fa-solid fa-road mr-1"></i>${bt.trafficSummary?.statusBadge || 'Thông thoáng'}</span>
                  ${seatsCsv ? `<span class="px-2 py-0.5 rounded-lg bg-[#EAF2FE] text-[#0066E6] text-[10px] font-bold"><i class="fa-solid fa-couch mr-1"></i>Ghế đẹp trống: ${seatsCsv.replace(/,/g, ', ')}</span>` : ''}
                  <span class="px-2 py-0.5 rounded-lg bg-slate-200/70 text-slate-700 text-[10px] font-semibold">Còn ${bt.availableSeats}/${bt.maxSeats} chỗ</span>
                </div>
              </div>

              <ul class="space-y-1 text-[11px] text-slate-600">
                ${(bt.reasons || []).slice(0, 3).map(r => `<li class="flex items-start gap-1.5"><i class="fa-solid fa-circle-check text-emerald-600 mt-0.5"></i><span>${r}</span></li>`).join('')}
              </ul>

              <button onclick="bookBestTripDirectly('${bt.tourId}', '${bt.departureId}', '${bt.vehicleType}', '${seatsCsv}', ${bt.requestedGuests || 2}, ${fromFloating})" class="may-btn-dark w-full py-2.5 text-xs">
                Chọn chuyến xe này ${seatsCsv ? `&amp; Giữ ghế ${seatsCsv.replace(/,/g, ', ')}` : ''} →
              </button>
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

async function bookBestTripDirectly(tourId, departureId, vehicleType, seatsCsv, guestsCount = 2, fromFloating = false) {
  try {
    const res = await fetch(`/api/tours/${tourId}`);
    const json = await res.json();
    if (!res.ok || !json.data) return;

    const tour = json.data;
    const dep = (tour.departures || []).find(d => d.id === departureId) || tour.departures?.[0];
    if (!dep) return;

    state.selectedTour = tour;
    state.selectedDeparture = dep;
    state.bookingDraft.adults = Math.max(1, Number(guestsCount) || 2);
    state.bookingDraft.children = 0;
    state.bookingDraft.vehicleType = vehicleType || 'COACH_SLEEPER';
    state.bookingDraft.seatMapData = null;
    state.bookingDraft.selectedSeats = seatsCsv ? seatsCsv.split(',').map(s => s.trim()).filter(Boolean) : [];

    if (fromFloating) closeFloatingMayAI();
    switchAppMode('customer');
    navigateCustomer('booking_info');
  } catch (e) {
    console.error('Lỗi mở đặt chuyến xe tốt nhất:', e);
  }
}

function openFloatingMayAI() {
  if (!state.floatingSessionId) {
    state.floatingSessionId = 'floating-' + Date.now();
  }
  document.getElementById('floating-mayai-overlay').classList.remove('hidden');
  const box = document.getElementById('floating-chat-messages');
  if (box.innerHTML.trim() === '') {
    box.innerHTML = `
      <div class="text-[11px] text-center text-slate-400 uppercase my-1">TRỢ LÝ A.I TRỰC TUYẾN 24/7</div>
      <div class="bg-white p-3.5 rounded-2xl border border-slate-200 text-slate-800 max-w-[90%] leading-relaxed">
        Chào bạn! Mây AI có thể <strong>tự động chấm điểm tìm chuyến xe tốt nhất</strong> (ít kẹt xe, ghế đẹp tầng 1, giá tối ưu) hoặc tư vấn tour theo ngân sách cho bạn.
      </div>
      <div class="flex flex-wrap gap-1.5">
        <button onclick="sendFloatingChat('Tìm chuyến xe tốt nhất cho 2 người')" class="may-chip text-xs">🚌 Tìm chuyến xe tốt nhất</button>
        <button onclick="sendFloatingChat('Chuyến xe Nha Trang nào tốt nhất, ít kẹt xe?')" class="may-chip text-xs">🌊 Xe đi Nha Trang tốt nhất</button>
        <button onclick="sendFloatingChat('Đà Lạt 3N2Đ dưới 4 triệu cho 2 người')" class="may-chip text-xs">🌲 Đà Lạt dưới 4tr</button>
      </div>
    `;
  }
}

function closeFloatingMayAI() {
  document.getElementById('floating-mayai-overlay').classList.add('hidden');
}

async function sendFloatingChat(overrideMsg = null) {
  const input = document.getElementById('floating-chat-input');
  const text = (overrideMsg || input.value).trim();
  if (!text) return;
  if (!overrideMsg) input.value = '';
  if (!state.floatingSessionId) state.floatingSessionId = 'floating-' + Date.now();

  const box = document.getElementById('floating-chat-messages');
  box.innerHTML += `<div class="flex justify-end"><div class="bg-slate-900 text-white p-3 rounded-2xl rounded-tr-none max-w-[85%] text-xs leading-relaxed">${formatAiChatText(text)}</div></div>`;

  const typingId = 'typing-' + Date.now();
  box.innerHTML += `<div id="${typingId}" class="bg-white p-3 rounded-2xl border border-slate-200 text-slate-500 text-xs max-w-[80%] animate-pulse"><i class="fa-solid fa-sparkles text-[#0066E6] mr-1.5"></i>Mây AI đang phân tích lịch xe &amp; dữ liệu tour...</div>`;
  box.scrollTop = box.scrollHeight;

  const headers = { 'Content-Type': 'application/json' };
  if (state.authToken) headers['Authorization'] = `Bearer ${state.authToken}`;

  const res = await fetch('/api/chatbot/message', {
    method: 'POST',
    headers,
    body: JSON.stringify({ message: text, session_id: state.floatingSessionId })
  });
  const data = await res.json();
  const typingEl = document.getElementById(typingId);
  if (typingEl) typingEl.remove();

  const d = data.data || {};
  const modeBadge = d.ai_mode === 'LIVE_LLM_API'
    ? `<div class="text-[10px] font-bold text-emerald-600 mb-1"><i class="fa-solid fa-bolt mr-1"></i>AI API Live (${d.llm_provider} · ${d.llm_model})</div>`
    : `<div class="text-[10px] font-semibold text-sky-600 mb-1"><i class="fa-solid fa-database mr-1"></i>Mây AI · Vector RAG &amp; Trip Optimizer</div>`;

  const bestTripsHtml = renderBestTripCardsHtml(d.best_trips || [], true);
  const cardsHtml = (!d.best_trips?.length ? (d.suggested_tours || []) : []).map(t => `
    <div class="may-card overflow-hidden mt-2">
      <img src="${t.featuredImage}" class="w-full h-28 object-cover">
      <div class="p-3">
        <div class="font-bold text-sm text-slate-900">${t.name}</div>
        <div class="text-xs text-slate-500 mb-2">${fmtDate(t.nextDepartureDate)} · Còn ${t.totalAvailableSeats} chỗ · ${fmtVND(t.basePrice)}/khách</div>
        <button onclick="closeFloatingMayAI(); openCustomerTourById('${t.id}')" class="w-full py-2 rounded-xl bg-slate-200 hover:bg-slate-900 hover:text-white text-xs font-semibold transition">Xem chi tiết &amp; chọn lịch</button>
      </div>
    </div>
  `).join('');

  const qrHtml = (d.quick_replies || []).length > 0
    ? `<div class="flex flex-wrap gap-1.5 mt-2.5">${d.quick_replies.map(qr => `<button onclick="sendFloatingChat('${qr.replace(/'/g, "\\'")}')" class="may-chip text-[11px]">${qr}</button>`).join('')}</div>`
    : '';

  box.innerHTML += `<div class="bg-white p-3.5 rounded-2xl border border-slate-200 text-slate-800 max-w-[94%] leading-relaxed">${modeBadge}<div>${formatAiChatText(d.reply || data.message || '')}</div>${bestTripsHtml}${cardsHtml}${qrHtml}</div>`;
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
            ['fa-bus', 'Tìm chuyến xe tốt nhất cho tôi'],
            ['fa-mountain', 'Đà Lạt 3N2Đ, dưới 4 triệu/người'],
            ['fa-umbrella-beach', 'Chuyến xe đi Nha Trang ít kẹt xe nhất cho 2 người'],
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
    return `<div class="flex justify-end"><div class="bg-slate-900 text-white text-sm p-3.5 rounded-2xl rounded-tr-none max-w-[85%]">${formatAiChatText(m.text)}</div></div>`;
  }
  if (m.isTyping) {
    return `<div class="may-card p-3.5 text-xs text-slate-500 max-w-[85%] animate-pulse"><i class="fa-solid fa-cloud text-[#0066E6] mr-1.5"></i>Mây AI đang gọi công cụ phân tích chuyến xe &amp; chỗ trống thời gian thực...</div>`;
  }

  const aiBadge = m.aiMode === 'LIVE_LLM_API'
    ? `<div class="text-[10px] font-bold text-emerald-600 mb-1"><i class="fa-solid fa-bolt mr-1"></i>AI API Live (${m.llmProvider} · ${m.llmModel})</div>`
    : `<div class="text-[10px] font-semibold text-sky-600 mb-1"><i class="fa-solid fa-microchip mr-1"></i>Mây AI · Vector RAG${m.toolCalled ? ` · Tool: ${m.toolCalled}` : ''}</div>`;

  let html = '';
  // Trip Plan Card (Page 2)
  if (m.tripPlan && !m.tours?.length && !m.bestTrips?.length && !m.noMatch) {
    html += `
      <div class="may-card p-4 text-xs space-y-1.5 my-2">
        <div class="text-[10px] font-bold tracking-wider text-slate-400 uppercase mb-1">CHUYẾN ĐI BẠN ĐANG LÊN KẾ HOẠCH</div>
        <div class="flex justify-between"><span class="text-slate-500">Điểm đến</span><strong>${m.tripPlan.destination || '—'}</strong></div>
        <div class="flex justify-between"><span class="text-slate-500">Thời gian</span><strong>${m.tripPlan.month || 'Linh hoạt'} · ${m.tripPlan.durationDays || 3}N${(m.tripPlan.durationDays || 3) - 1}Đ</strong></div>
        <div class="flex justify-between"><span class="text-slate-500">Ngân sách</span><strong>${m.tripPlan.budgetMax ? 'Tối đa ' + fmtVND(m.tripPlan.budgetMax) + '/người' : 'Linh hoạt'}</strong></div>
      </div>
    `;
  }

  // No Match Card (Page 8)
  if (m.noMatch) {
    html += `
      <div class="may-card p-5 text-center my-2">
        <div class="w-10 h-10 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-2"><i class="fa-solid fa-magnifying-glass"></i></div>
        <h3 class="font-bold text-lg text-slate-900 mb-1">Chưa có tour phù hợp</h3>
        <p class="text-xs text-slate-500 mb-3">${formatAiChatText(m.text || 'Mây chưa tìm được tour đúng ngày và trong ngân sách bạn chọn.')}</p>
        <div class="bg-slate-50 rounded-xl p-3 text-xs text-slate-700 mb-2">
          <strong>${m.tripPlan?.destination || 'Điểm đến'} · ${m.tripPlan?.durationDays || 3}N2Đ</strong><br>
          ${m.tripPlan?.adults || 2} người lớn · ${m.tripPlan?.budgetMax ? 'Dưới ' + fmtVND(m.tripPlan.budgetMax) + '/người' : 'Đang lọc lịch'}
        </div>
      </div>
    `;
  }

  // Best Vehicle Trips Cards (Tự động chấm điểm chuyến xe tốt nhất)
  if (m.bestTrips && m.bestTrips.length > 0) {
    html += `<div class="may-card p-3.5 text-sm text-slate-800 max-w-[95%] mb-2">${aiBadge}${formatAiChatText(m.text)}</div>`;
    html += renderBestTripCardsHtml(m.bestTrips, false);
  }
  // Matching Tours (Page 3)
  else if (m.tours && m.tours.length > 0) {
    html += `<div class="may-card p-3.5 text-sm text-slate-800 max-w-[95%] mb-2">${aiBadge}${formatAiChatText(m.text)}</div>`;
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
    html = `<div class="may-card p-3.5 text-sm text-slate-800 max-w-[92%] leading-relaxed">${aiBadge}${formatAiChatText(m.text)}</div>` + html;
  }

  // Quick Replies
  if (m.quickReplies && m.quickReplies.length > 0) {
    html += `
      <div class="flex flex-wrap gap-2 mt-2">
        ${m.quickReplies.map(qr => `
          <button onclick="handleMayAIQuickReply('${qr.replace(/'/g, "\\'")}')" class="may-chip text-xs">${qr}</button>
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
  state.mayAI.messages.push({ role: 'bot', isTyping: true, text: '' });
  renderMayAIScreen();

  const headers = { 'Content-Type': 'application/json' };
  if (state.authToken) headers['Authorization'] = `Bearer ${state.authToken}`;

  const res = await fetch('/api/chatbot/message', {
    method: 'POST',
    headers,
    body: JSON.stringify({ message: text, session_id: state.mayAI.sessionId })
  });
  const data = await res.json();
  state.mayAI.messages = state.mayAI.messages.filter(m => !m.isTyping);

  const d = data.data || {};
  if (d.trip_plan) {
    state.mayAI.tripPlan = d.trip_plan;
    if (d.trip_plan.adults) state.mayAI.adults = d.trip_plan.adults;
    if (d.trip_plan.children !== undefined) state.mayAI.children = d.trip_plan.children;
  }
  if (d.suggested_tours?.length) state.mayAI.lastTours = d.suggested_tours;

  state.mayAI.messages.push({
    role: 'bot',
    text: d.reply || data.message || '',
    aiMode: d.ai_mode,
    llmProvider: d.llm_provider,
    llmModel: d.llm_model,
    toolCalled: d.tool_called,
    tripPlan: d.trip_plan,
    bestTrips: d.best_trips || [],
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
  } else if (qr === 'Đổi sang Xe du lịch chạy thẳng') {
    sendMayAIMessage('Tìm chuyến xe tốt nhất loại Xe du lịch chạy thẳng không ghé trạm');
  } else if (qr === 'Đổi sang Xe khách giường nằm') {
    sendMayAIMessage('Tìm chuyến xe tốt nhất loại Xe khách giường nằm 2 tầng');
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
    refreshOrderNotificationBadge();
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
    refreshOrderNotificationBadge();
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
  refreshCustomerProfile();
  refreshOrderNotificationBadge();
};

/**
 * Controller Cổng Hướng Dẫn Viên (/guide) - Chỉ hiển thị lịch của chính HDV đang đăng nhập
 */

const GUIDE_TOKEN_KEY = 'may_guide_token';
const GUIDE_USER_KEY = 'may_guide_user';

const gState = {
  token: localStorage.getItem(GUIDE_TOKEN_KEY),
  user: JSON.parse(localStorage.getItem(GUIDE_USER_KEY) || 'null'),
  tab: 'schedule',
  trips: [],
  selectedTrip: null,
  filter: 'all',
  search: ''
};

const fmtDate = (iso) => iso ? new Date(iso).toLocaleDateString('vi-VN') : '';
const fmtRange = (d1, d2) => {
  if (!d1) return '';
  const a = new Date(d1);
  const b = d2 ? new Date(d2) : a;
  return `${String(a.getDate()).padStart(2, '0')} – ${String(b.getDate()).padStart(2, '0')}/${String(b.getMonth() + 1).padStart(2, '0')}/${b.getFullYear()}`;
};

function fillGuideDemo(email, password) {
  document.getElementById('guide-email').value = email;
  document.getElementById('guide-password').value = password;
}

async function submitGuideLogin() {
  const email = document.getElementById('guide-email').value.trim();
  const password = document.getElementById('guide-password').value;
  const errBox = document.getElementById('guide-login-error');
  errBox.classList.add('hidden');

  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, expectedPortal: 'guide' })
  });
  const data = await res.json();

  if (res.ok && data.status === 'success') {
    gState.token = data.data.token;
    gState.user = data.data.user;
    localStorage.setItem(GUIDE_TOKEN_KEY, gState.token);
    localStorage.setItem(GUIDE_USER_KEY, JSON.stringify(gState.user));
    showGuidePortal();
  } else {
    errBox.innerText = data.message || 'Đăng nhập thất bại.';
    errBox.classList.remove('hidden');
  }
}

function logoutGuide() {
  gState.token = null;
  gState.user = null;
  localStorage.removeItem(GUIDE_TOKEN_KEY);
  localStorage.removeItem(GUIDE_USER_KEY);
  document.getElementById('guide-portal-screen').classList.add('hidden');
  document.getElementById('guide-login-screen').classList.remove('hidden');
}

async function gFetch(url, options = {}) {
  const headers = { ...(options.headers || {}), Authorization: `Bearer ${gState.token}` };
  const res = await fetch(url, { ...options, headers });
  if (res.status === 401 || res.status === 403) logoutGuide();
  return res;
}

function showGuidePortal() {
  if (!gState.token || !gState.user || gState.user.role !== 'GUIDE') {
    logoutGuide();
    return;
  }
  document.getElementById('guide-login-screen').classList.add('hidden');
  document.getElementById('guide-portal-screen').classList.remove('hidden');
  loadGuideTrips();
}

async function loadGuideTrips() {
  const res = await gFetch('/api/guides/schedule');
  const data = await res.json();
  gState.trips = data.data || [];
  if (!gState.selectedTrip || !gState.trips.some(t => t.departure_id === gState.selectedTrip.departure_id)) {
    gState.selectedTrip = gState.trips[0] || null;
  } else {
    gState.selectedTrip = gState.trips.find(t => t.departure_id === gState.selectedTrip.departure_id);
  }
  renderGuideScreen();
}

function switchGuideTab(tab) {
  gState.tab = tab;
  ['schedule', 'passengers', 'account'].forEach(k => {
    const el = document.getElementById(`gnav-${k}`);
    if (el) el.className = k === tab ? 'font-semibold text-sky-600' : 'font-medium text-slate-500';
  });
  renderGuideScreen();
}

function renderGuideScreen() {
  const root = document.getElementById('guide-screen-root');
  const trips = gState.trips;
  const totalGuests = trips.reduce((s, t) => s + (t.passengers_count || 0), 0);

  if (gState.tab === 'schedule') {
    const tripDays = trips.map(t => new Date(t.departure_date).getDate());
    const daysGrid = Array.from({ length: 31 }, (_, i) => i + 1);

    root.innerHTML = `
      <h1 class="text-2xl font-extrabold text-slate-900 mb-1">Lịch của tôi</h1>
      <p class="text-xs text-slate-500 mb-4">Chào ${gState.user.fullName}, sẵn sàng cho chuyến đi mới!</p>

      <div class="rounded-2xl p-5 text-white mb-4 grid grid-cols-2 gap-4 shadow-md" style="background: linear-gradient(135deg, #0077E6 0%, #005BB5 100%);">
        <div><div class="text-2xl font-extrabold">${String(trips.length).padStart(2, '0')} chuyến</div><div class="text-xs text-sky-100">Tháng 12/2026</div></div>
        <div><div class="text-2xl font-extrabold">${totalGuests} khách</div><div class="text-xs text-sky-100">Bạn sẽ đồng hành</div></div>
      </div>

      <div class="may-card p-4 mb-5">
        <div class="font-bold text-sm text-slate-900 mb-3">Tháng 12 / 2026</div>
        <div class="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-slate-400 mb-2">
          <span>T2</span><span>T3</span><span>T4</span><span>T5</span><span>T6</span><span>T7</span><span>CN</span>
        </div>
        <div class="grid grid-cols-7 gap-1 text-center text-xs">
          <span></span>
          ${daysGrid.map(day => `<div class="py-1.5 rounded-lg ${tripDays.includes(day) ? 'bg-[#EAF2FE] text-[#0066E6] font-extrabold ring-1 ring-sky-300' : 'text-slate-700'}">${day}</div>`).join('')}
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
            <button onclick="openTripPassengers('${t.departure_id}')" class="w-full py-2.5 rounded-xl bg-slate-200 hover:bg-slate-900 hover:text-white text-slate-800 text-xs font-semibold transition">Xem chuyến &amp; danh sách khách</button>
          </div>
        `).join('') : '<div class="may-card p-6 text-center text-xs text-slate-500">Bạn chưa được phân công chuyến đi nào.</div>'}
      </div>
    `;
  }

  else if (gState.tab === 'passengers') {
    const trip = gState.selectedTrip;
    if (!trip) {
      root.innerHTML = '<div class="may-card p-6 text-center text-xs text-slate-500">Bạn chưa có chuyến đi nào.</div>';
      return;
    }

    const allPax = trip.passengers || [];
    const shownPax = allPax.filter(p => {
      if (gState.filter === 'missing' && p.checkedIn) return false;
      if (gState.search && !p.name.toLowerCase().includes(gState.search) && !p.phone.includes(gState.search)) return false;
      return true;
    });
    const pct = trip.passengers_count > 0 ? Math.round((trip.checked_in_count / trip.passengers_count) * 100) : 0;

    root.innerHTML = `
      <h1 class="text-2xl font-extrabold text-slate-900 mb-0.5">Danh sách khách</h1>
      <p class="text-xs text-slate-500 mb-4">${trip.departure_code} · ${trip.destination} · ${fmtRange(trip.departure_date, trip.return_date)}</p>

      <div class="rounded-2xl p-4 text-white mb-4 shadow-md" style="background: linear-gradient(135deg, #0077E6 0%, #005BB5 100%);">
        <div class="text-2xl font-extrabold mb-0.5">${trip.checked_in_count} / ${trip.passengers_count} khách</div>
        <div class="text-xs text-sky-100 mb-3">Đã có mặt tại điểm đón · Còn ${Math.max(0, trip.passengers_count - trip.checked_in_count)} khách</div>
        <div class="w-full bg-white/25 h-1.5 rounded-full overflow-hidden"><div class="bg-white h-full rounded-full" style="width:${pct}%"></div></div>
      </div>

      <input type="text" value="${gState.search}" onkeyup="gState.search=this.value.toLowerCase(); renderGuideScreen()" placeholder="Tìm tên, số điện thoại, mã đơn…" class="may-input mb-3">

      <div class="flex items-center gap-4 text-xs font-semibold mb-4">
        <button onclick="gState.filter='all'; renderGuideScreen()" class="${gState.filter === 'all' ? 'text-[#0066E6] font-bold' : 'text-slate-500'}">Tất cả (${allPax.length} đơn)</button>
        <button onclick="gState.filter='missing'; renderGuideScreen()" class="${gState.filter === 'missing' ? 'text-[#0066E6] font-bold' : 'text-slate-500'}">Chưa có mặt (${allPax.filter(p => !p.checkedIn).length})</button>
      </div>

      <div class="space-y-2.5 mb-4">
        ${shownPax.map(p => `
          <div class="may-card p-3.5 flex items-center justify-between">
            <div><div class="font-bold text-sm text-slate-900">${p.name}</div><div class="text-xs text-slate-500">${p.bookingCode} · ${p.type} · ${p.phone}</div></div>
            <button onclick="togglePaxCheckIn('${p.bookingId}', ${!p.checkedIn})" class="w-8 h-8 rounded-lg flex items-center justify-center text-xs transition ${p.checkedIn ? 'bg-slate-200 text-slate-800' : 'bg-slate-100 text-slate-400 hover:bg-sky-50 hover:text-[#0066E6]'}"><i class="fa-solid ${p.checkedIn ? 'fa-check' : 'fa-plus'}"></i></button>
          </div>
        `).join('')}
      </div>

      ${trip.operator_notes?.length ? `<div class="rounded-2xl p-4 border mb-6" style="background:#FFF3E0;border-color:#FDE68A;"><div class="text-[10px] font-bold text-amber-900 uppercase mb-1">LƯU Ý TỪ ĐIỀU HÀNH</div><p class="text-xs text-amber-950 font-medium">${trip.operator_notes.join(' · ')}</p></div>` : ''}
    `;
  }

  else if (gState.tab === 'account') {
    root.innerHTML = `
      <h1 class="text-2xl font-extrabold text-slate-900 mb-4">Tài khoản HDV</h1>
      <div class="may-card p-5 mb-4">
        <div class="font-bold text-lg text-slate-900">${gState.user.fullName}</div>
        <div class="text-xs text-slate-500 mb-2">${gState.user.email} · ${gState.user.phone || ''}</div>
        <span class="text-[11px] font-bold bg-[#EAF2FE] text-[#0066E6] px-2.5 py-1 rounded-lg">${gState.user.role}</span>
      </div>
      <button onclick="logoutGuide()" class="w-full py-3 rounded-xl bg-rose-50 text-rose-600 font-semibold text-sm">Đăng xuất</button>
    `;
  }
}

function openTripPassengers(depId) {
  gState.selectedTrip = gState.trips.find(t => t.departure_id === depId);
  switchGuideTab('passengers');
}

async function togglePaxCheckIn(bookingId, checkedIn) {
  await gFetch('/api/guides/checkin', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ booking_id: bookingId, checked_in: checkedIn })
  });
  await loadGuideTrips();
}

window.onload = () => {
  if (gState.token && gState.user && gState.user.role === 'GUIDE') showGuidePortal();
};

/**
 * Dịch vụ Đồng bộ Toàn bộ 11 Bảng Dữ liệu với Supabase Cloud (PostgreSQL + Prisma ORM)
 * Nguyên tắc nhóm: Non-destructive Upsert (không bao giờ xóa nhầm dữ liệu chung của các thành viên khác).
 * Khi SKIP_SUPABASE_SYNC=1 (trong lúc chạy Unit/E2E test), tự động bỏ qua để không làm bẩn CSDL chung.
 */

const db = require('../config/database');
const env = require('../config/env');

let prismaClient = null;
let prismaFailed = false;

function getPrismaClient() {
  if (prismaFailed || process.env.SKIP_SUPABASE_SYNC === '1') return null;
  if (!env.DATABASE_URL || env.DATABASE_URL.includes('localhost:5432/tour_booking_db')) return null;
  if (!prismaClient) {
    try {
      const { PrismaClient } = require('@prisma/client');
      prismaClient = new PrismaClient();
    } catch {
      prismaFailed = true;
      return null;
    }
  }
  return prismaClient;
}

function parseFlexibleDate(val, fallback = new Date()) {
  if (!val) return fallback;
  if (val instanceof Date && !isNaN(val.getTime())) return val;
  const str = String(val).trim();
  const dmyMatch = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (dmyMatch) {
    const [, d, m, y] = dmyMatch;
    const parsed = new Date(`${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}T08:00:00Z`);
    if (!isNaN(parsed.getTime())) return parsed;
  }
  const iso = new Date(str);
  return isNaN(iso.getTime()) ? fallback : iso;
}

function parseGuestsInt(val) {
  if (typeof val === 'number' && Number.isFinite(val)) return Math.max(1, Math.round(val));
  const m = String(val || '').match(/\d+/);
  return m ? Math.max(1, parseInt(m[0], 10)) : 2;
}

function parseBudgetInt(val) {
  if (typeof val === 'number' && Number.isFinite(val)) return Math.max(0, Math.round(val));
  const s = String(val || '').toLowerCase();
  const nums = s.match(/\d+(?:[.,]\d+)?/g);
  if (!nums || nums.length === 0) return 4000000;
  const last = parseFloat(nums[nums.length - 1].replace(/\./g, '').replace(',', '.'));
  if (s.includes('triệu') || s.includes('tr') || last < 1000) {
    return Math.round(last * 1000000);
  }
  return Math.round(last);
}

function normalizeRole(role) {
  const valid = ['GUEST', 'CUSTOMER', 'GUIDE', 'OPERATOR', 'ADMIN'];
  return valid.includes(role) ? role : 'CUSTOMER';
}

function normalizeDepartureStatus(status) {
  const valid = ['OPEN', 'FULL', 'CONFIRMED', 'CANCELLED', 'COMPLETED'];
  return valid.includes(status) ? status : 'OPEN';
}

function normalizeBookingStatus(status) {
  const valid = ['PENDING_HOLD', 'DEPOSITED', 'PAID_FULL', 'HOLD_EXPIRED', 'CANCELLED', 'REFUNDED'];
  return valid.includes(status) ? status : 'PENDING_HOLD';
}

function normalizePaymentType(type) {
  if (type === 'DEPOSIT' || type === 'REMAINING' || type === 'REFUND') return type;
  if (type === 'FULL') return 'REMAINING';
  return 'DEPOSIT';
}

function normalizePaymentStatus(status) {
  const valid = ['PENDING', 'SUCCESS', 'FAILED'];
  if (status === 'PAID') return 'SUCCESS';
  return valid.includes(status) ? status : 'SUCCESS';
}

function normalizeNotificationType(type) {
  const valid = ['BOOKING_HOLD', 'BOOKING_DEPOSITED', 'BOOKING_PAID_FULL', 'BOOKING_CANCELLED', 'BOOKING_INFO'];
  return valid.includes(type) ? type : 'BOOKING_INFO';
}

async function upsertTour(tour, prisma = getPrismaClient()) {
  if (!prisma || !tour?.id) return;
  const payload = {
    name: tour.name,
    slug: tour.slug || `${tour.id}`,
    description: tour.description || '',
    destination: tour.destination || 'Việt Nam',
    durationDays: Number(tour.durationDays) || 3,
    durationNights: Number(tour.durationNights ?? Math.max(0, (Number(tour.durationDays) || 3) - 1)),
    basePrice: Number(tour.basePrice) || 0,
    featuredImage: tour.featuredImage || 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=900',
    galleryImages: Array.isArray(tour.galleryImages) ? tour.galleryImages : [],
    itinerary: tour.itinerary || [],
    routeMap: tour.routeMap || null,
    included: Array.isArray(tour.included) ? tour.included : [],
    excluded: Array.isArray(tour.excluded) ? tour.excluded : [],
    isActive: tour.status !== 'Tạm ngưng' && tour.status !== 'Lưu trữ' && tour.isActive !== false
  };
  await prisma.tour.upsert({
    where: { id: tour.id },
    update: payload,
    create: { id: tour.id, ...payload }
  });
}

async function upsertDeparture(dep, prisma = getPrismaClient()) {
  if (!prisma || !dep?.id || !dep?.tourId) return;
  const depDate = parseFlexibleDate(dep.departureDate);
  const retDate = parseFlexibleDate(dep.returnDate, depDate);
  const deadline = parseFlexibleDate(dep.bookingDeadline, depDate);
  const payload = {
    tourId: dep.tourId,
    departureDate: depDate,
    returnDate: retDate,
    departureTime: dep.departureTime || null,
    estimatedArrivalTime: dep.estimatedArrivalTime || null,
    vehicleName: dep.vehicleName || null,
    vehicleCode: dep.vehicleCode || dep.code || null,
    stationName: dep.stationName || dep.pickupPoint || null,
    dropoffStation: dep.dropoffStation || null,
    adultPrice: Number(dep.adultPrice) || 0,
    childPrice: Number(dep.childPrice) || Math.round((Number(dep.adultPrice) || 0) * 0.7),
    maxSeats: Number(dep.maxSeats) || 16,
    minSeats: Number(dep.minSeats) || 6,
    bookingDeadline: deadline,
    status: normalizeDepartureStatus(dep.status)
  };
  await prisma.departure.upsert({
    where: { id: dep.id },
    update: payload,
    create: { id: dep.id, ...payload }
  });
}

async function upsertGuideProfile(guide, validUserIds = null, prisma = getPrismaClient()) {
  if (!prisma || !guide?.id || !guide?.userId) return;
  if (validUserIds && !validUserIds.has(guide.userId)) return;
  const payload = {
    userId: guide.userId,
    languages: Array.isArray(guide.languages) ? guide.languages : ['Tiếng Việt'],
    bio: guide.bio || guide.routes || null,
    rating: Number(guide.rating) || 5.0
  };
  await prisma.guideProfile.upsert({
    where: { id: guide.id },
    update: { languages: payload.languages, bio: payload.bio, rating: payload.rating },
    create: { id: guide.id, ...payload }
  });
}

async function upsertGuideAssignment(assign, prisma = getPrismaClient()) {
  if (!prisma || !assign?.guideId || !assign?.departureId) return;
  await prisma.guideAssignment.upsert({
    where: {
      guideId_departureId: {
        guideId: assign.guideId,
        departureId: assign.departureId
      }
    },
    update: { assignedAt: parseFlexibleDate(assign.assignedAt) },
    create: {
      id: assign.id || `assign-${Date.now()}`,
      guideId: assign.guideId,
      departureId: assign.departureId,
      assignedAt: parseFlexibleDate(assign.assignedAt)
    }
  });
}

async function upsertBooking(bk, validUserIds = null, prisma = getPrismaClient()) {
  if (!prisma || !bk?.id || !bk?.departureId) return;
  const safeUserId = bk.userId && (!validUserIds || validUserIds.has(bk.userId)) ? bk.userId : null;
  const payload = {
    bookingCode: bk.bookingCode,
    userId: safeUserId,
    departureId: bk.departureId,
    adultsCount: Number(bk.adultsCount) || 1,
    childrenCount: Number(bk.childrenCount) || 0,
    seatNumbers: Array.isArray(bk.seatNumbers) ? bk.seatNumbers : [],
    totalAmount: Number(bk.totalAmount) || 0,
    depositAmount: Number(bk.depositAmount) || 0,
    remainingAmount: Number(bk.remainingAmount) || 0,
    status: normalizeBookingStatus(bk.status),
    holdExpiresAt: parseFlexibleDate(bk.holdExpiresAt),
    contactName: bk.contactName || 'Khách hàng',
    contactPhone: bk.contactPhone || '',
    contactEmail: bk.contactEmail || '',
    notes: bk.notes || null
  };
  await prisma.booking.upsert({
    where: { id: bk.id },
    update: payload,
    create: { id: bk.id, createdAt: parseFlexibleDate(bk.createdAt), ...payload }
  });
}

async function upsertPayment(pay, prisma = getPrismaClient()) {
  if (!prisma || !pay?.id || !pay?.bookingId || !pay?.transactionId) return;
  const payload = {
    bookingId: pay.bookingId,
    transactionId: pay.transactionId,
    paymentType: normalizePaymentType(pay.paymentType),
    gateway: pay.gateway || 'PAYOS',
    amount: Number(pay.amount) || 0,
    status: normalizePaymentStatus(pay.status),
    rawPayload: pay.rawPayload || (pay.paymentType === 'FULL' ? { originalPaymentType: 'FULL' } : null)
  };
  await prisma.payment.upsert({
    where: { transactionId: pay.transactionId },
    update: payload,
    create: { id: pay.id, createdAt: parseFlexibleDate(pay.createdAt), ...payload }
  });
}

async function upsertNotification(notif, validUserIds = null, validBookingIds = null, prisma = getPrismaClient()) {
  if (!prisma || !notif?.id) return;
  const safeUserId = notif.userId && (!validUserIds || validUserIds.has(notif.userId)) ? notif.userId : null;
  const safeBookingId = notif.bookingId && (!validBookingIds || validBookingIds.has(notif.bookingId)) ? notif.bookingId : null;
  const payload = {
    userId: safeUserId,
    userEmail: notif.userEmail || null,
    bookingId: safeBookingId,
    bookingCode: notif.bookingCode || null,
    type: normalizeNotificationType(notif.type),
    title: notif.title || 'Thông báo đặt tour',
    message: notif.message || '',
    read: Boolean(notif.read)
  };
  await prisma.notification.upsert({
    where: { id: notif.id },
    update: payload,
    create: { id: notif.id, createdAt: parseFlexibleDate(notif.createdAt), ...payload }
  });
}

async function upsertCustomTourRequest(reqItem, validUserIds = null, prisma = getPrismaClient()) {
  if (!prisma || !reqItem?.id) return;
  const safeUserId = reqItem.userId && (!validUserIds || validUserIds.has(reqItem.userId)) ? reqItem.userId : null;
  const payload = {
    userId: safeUserId,
    destination: reqItem.destination || 'Việt Nam',
    estimatedDate: parseFlexibleDate(reqItem.estimatedDate),
    durationDays: Number(reqItem.durationDays) || 3,
    guestsCount: parseGuestsInt(reqItem.guestsCount),
    budget: parseBudgetInt(reqItem.budget),
    requirements: reqItem.requirements || (Array.isArray(reqItem.styles) ? reqItem.styles.join(', ') : ''),
    contactName: reqItem.contactName || 'Khách hàng',
    contactPhone: reqItem.contactPhone || '',
    contactEmail: reqItem.contactEmail || '',
    quotedPrice: reqItem.quotedPrice !== null && reqItem.quotedPrice !== undefined ? Number(reqItem.quotedPrice) : null,
    status: reqItem.status || 'NEW'
  };
  await prisma.customTourRequest.upsert({
    where: { id: reqItem.id },
    update: payload,
    create: { id: reqItem.id, createdAt: parseFlexibleDate(reqItem.createdAt), ...payload }
  });
}

async function upsertBlogPost(post, fallbackAuthorId = 'usr-operator-01', validTourIds = null, prisma = getPrismaClient()) {
  if (!prisma || !post?.id) return;
  const safeTourId = post.tourId && (!validTourIds || validTourIds.has(post.tourId)) ? post.tourId : null;
  const serializedContent = typeof post.content === 'string'
    ? post.content
    : JSON.stringify(post.content || []);
  const tags = Array.isArray(post.tags) && post.tags.length > 0
    ? post.tags
    : [post.category, post.status, post.readTime].filter(Boolean);
  const payload = {
    title: post.title,
    slug: post.slug || post.id,
    summary: post.summary || '',
    content: serializedContent,
    coverImage: post.coverImage || 'https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?w=900',
    authorId: post.authorId || fallbackAuthorId,
    tourId: safeTourId,
    tags,
    publishedAt: parseFlexibleDate(post.publishedAt)
  };
  await prisma.blogPost.upsert({
    where: { id: post.id },
    update: payload,
    create: { id: post.id, ...payload }
  });
}

async function upsertRefundPolicy(policy, idx = 0, prisma = getPrismaClient()) {
  if (!prisma || !policy) return;
  const id = policy.id || `rp-policy-${idx + 1}`;
  const payload = {
    minDaysBeforeDeparture: Number(policy.minDaysBeforeDeparture) || 0,
    maxDaysBeforeDeparture: Number(policy.maxDaysBeforeDeparture) || 0,
    refundPercentage: Number(policy.refundPercentage) || 0,
    description: policy.description || ''
  };
  await prisma.refundPolicy.upsert({
    where: { id },
    update: payload,
    create: { id, ...payload }
  });
}

/**
 * Đồng bộ toàn bộ 11 bảng từ kho dữ liệu chuẩn lên Supabase Cloud (Non-destructive)
 * và kéo các tài khoản mới được tạo từ thành viên khác trên Supabase về local store.
 */
async function syncAllToSupabase() {
  const prisma = getPrismaClient();
  if (!prisma) {
    return { synced: false, reason: 'SKIP_OR_NO_PRISMA' };
  }

  db.load();

  // 1. User: kéo user từ Supabase về trước để bảo toàn 100% tài khoản chung của nhóm, sau đó đẩy user còn thiếu lên
  const remoteUsers = await prisma.user.findMany();
  const remoteByEmail = new Map(remoteUsers.map(u => [u.email.toLowerCase(), u]));
  const remoteIds = new Set(remoteUsers.map(u => u.id));

  for (const lu of db.data.users || []) {
    if (!remoteByEmail.has(lu.email.toLowerCase()) && !remoteIds.has(lu.id)) {
      const created = await prisma.user.create({
        data: {
          id: lu.id,
          email: lu.email,
          passwordHash: lu.passwordHash,
          fullName: lu.fullName,
          phone: lu.phone || '',
          avatarUrl: lu.avatarUrl || null,
          address: lu.address || null,
          dateOfBirth: lu.dateOfBirth || null,
          gender: lu.gender || null,
          guideId: lu.guideId || null,
          role: normalizeRole(lu.role)
        }
      });
      remoteIds.add(created.id);
      remoteByEmail.set(created.email.toLowerCase(), created);
    }
  }

  // 2. Tour
  const validTourIds = new Set();
  for (const t of db.data.tours || []) {
    await upsertTour(t, prisma);
    validTourIds.add(t.id);
  }

  // 3. Departure
  const validDepartureIds = new Set();
  for (const d of db.data.departures || []) {
    if (validTourIds.has(d.tourId)) {
      await upsertDeparture(d, prisma);
      validDepartureIds.add(d.id);
    }
  }

  // 4. GuideProfile
  const validGuideIds = new Set();
  for (const g of db.data.guides || []) {
    if (remoteIds.has(g.userId)) {
      await upsertGuideProfile(g, remoteIds, prisma);
      validGuideIds.add(g.id);
    }
  }

  // 5. GuideAssignment
  for (const a of db.data.guideAssignments || []) {
    if (validGuideIds.has(a.guideId) && validDepartureIds.has(a.departureId)) {
      await upsertGuideAssignment(a, prisma);
    }
  }

  // 6. Booking
  const validBookingIds = new Set();
  for (const b of db.data.bookings || []) {
    if (validDepartureIds.has(b.departureId)) {
      await upsertBooking(b, remoteIds, prisma);
      validBookingIds.add(b.id);
    }
  }

  // 7. Payment
  for (const p of db.data.payments || []) {
    if (validBookingIds.has(p.bookingId)) {
      await upsertPayment(p, prisma);
    }
  }

  // 8. Notification
  for (const n of db.data.notifications || []) {
    await upsertNotification(n, remoteIds, validBookingIds, prisma);
  }

  // 9. CustomTourRequest
  for (const c of db.data.customTourRequests || []) {
    await upsertCustomTourRequest(c, remoteIds, prisma);
  }

  // 10. BlogPost
  const fallbackAuthor = remoteIds.has('usr-operator-01')
    ? 'usr-operator-01'
    : Array.from(remoteIds)[0];
  for (const bp of db.data.blogPosts || []) {
    await upsertBlogPost(bp, fallbackAuthor, validTourIds, prisma);
  }

  // 11. RefundPolicy
  const policies = db.data.refundPolicies || [];
  for (let i = 0; i < policies.length; i++) {
    await upsertRefundPolicy(policies[i], i, prisma);
  }

  const counts = {
    user: await prisma.user.count(),
    tour: await prisma.tour.count(),
    departure: await prisma.departure.count(),
    booking: await prisma.booking.count(),
    payment: await prisma.payment.count(),
    notification: await prisma.notification.count(),
    guideProfile: await prisma.guideProfile.count(),
    guideAssignment: await prisma.guideAssignment.count(),
    customTourRequest: await prisma.customTourRequest.count(),
    blogPost: await prisma.blogPost.count(),
    refundPolicy: await prisma.refundPolicy.count()
  };

  return { synced: true, counts };
}

async function checkSupabaseHealth() {
  const prisma = getPrismaClient();
  if (!prisma) {
    return { connected: false, mode: 'local-store', latencyMs: 0 };
  }
  const start = Date.now();
  try {
    const userCount = await prisma.user.count();
    const tourCount = await prisma.tour.count();
    return {
      connected: true,
      mode: 'supabase-postgresql',
      latencyMs: Date.now() - start,
      users: userCount,
      tours: tourCount
    };
  } catch (err) {
    return {
      connected: false,
      mode: 'fallback-local-store',
      latencyMs: Date.now() - start,
      error: err.message
    };
  }
}

function fireAndForget(promiseFactory, tag = 'SupabaseSync') {
  if (process.env.SKIP_SUPABASE_SYNC === '1') return;
  Promise.resolve()
    .then(promiseFactory)
    .catch(err => {
      console.warn(`[${tag}]`, err.message);
    });
}

module.exports = {
  getPrismaClient,
  syncAllToSupabase,
  checkSupabaseHealth,
  fireAndForget,
  upsertTour,
  upsertDeparture,
  upsertGuideProfile,
  upsertGuideAssignment,
  upsertBooking,
  upsertPayment,
  upsertNotification,
  upsertCustomTourRequest,
  upsertBlogPost,
  upsertRefundPolicy
};

/**
 * Model Quản lý Đặt Chỗ, Giữ Chỗ & Sơ đồ Ghế (Booking Model)
 */

const db = require('../config/database');
const { calculateAvailableSeats, processSeatReservation, isHoldExpired, BookingStatus } = require('../services/booking.service');
const { calculateRefund } = require('../services/refund.service');
const SupabaseSync = require('../services/supabase-sync.service');

function getPaidAmount(booking) {
  if (booking.status === BookingStatus.PAID_FULL) return booking.totalAmount || 0;
  if (booking.status === BookingStatus.DEPOSITED) return booking.depositAmount || 0;
  return 0;
}

function normalizeVehicleType(type, departure = null) {
  if (type === 'TOUR_BUS' || type === 'COACH_SLEEPER') return type;
  const name = (departure?.vehicleName || '').toLowerCase();
  if (name.includes('giường')) return 'COACH_SLEEPER';
  return 'COACH_SLEEPER';
}

function buildVehicleSnapshot(departure, vehicleType = 'COACH_SLEEPER') {
  const vType = normalizeVehicleType(vehicleType, departure);
  const rawName = departure?.vehicleName || '';
  const isRawSleeper = rawName.toLowerCase().includes('giường');

  if (vType === 'TOUR_BUS') {
    return {
      vehicleType: 'TOUR_BUS',
      vehicleTypeLabel: 'Xe du lịch (Ghế ngồi 1 tầng · Không ghé trạm)',
      vehicleName: rawName && !isRawSleeper ? rawName : 'Xe du lịch ghế ngồi Mây Travel',
      vehicleCode: departure?.vehicleCode || departure?.code || 'MAY-DL',
      stationName: departure?.stationName || departure?.pickupPoint || 'Điểm đón trung tâm',
      dropoffStation: departure?.dropoffStation || 'Điểm kết thúc hành trình',
      departureTime: departure?.departureTime || '08:00',
      estimatedArrivalTime: departure?.estimatedArrivalTime || '13:30',
      hasRestStops: false,
      decksCount: 1,
      seatStyle: 'SEAT'
    };
  }

  return {
    vehicleType: 'COACH_SLEEPER',
    vehicleTypeLabel: 'Xe khách (Giường nằm 2 tầng · Có ghé trạm)',
    vehicleName: rawName && isRawSleeper ? rawName : 'Xe khách giường nằm 2 tầng Mây Travel',
    vehicleCode: departure?.vehicleCode || departure?.code || 'MAY-XK',
    stationName: departure?.stationName || departure?.pickupPoint || 'Bến xe đón khách',
    dropoffStation: departure?.dropoffStation || 'Bến xe trả khách',
    departureTime: departure?.departureTime || '06:30',
    estimatedArrivalTime: departure?.estimatedArrivalTime || '13:30',
    hasRestStops: true,
    decksCount: 2,
    seatStyle: 'SLEEPER'
  };
}

function buildSeatDecks(maxSeats = 22, vehicleType = 'COACH_SLEEPER') {
  const total = Math.max(Number(maxSeats) || 16, 12);
  if (vehicleType === 'TOUR_BUS') {
    const seats = [];
    for (let i = 1; i <= total; i++) {
      seats.push(`A${String(i).padStart(2, '0')}`);
    }
    return [
      {
        id: 'deck-1',
        name: 'Khoang ghế ngồi (1 tầng · Không giường nằm)',
        seats
      }
    ];
  }

  const perDeck = Math.ceil(total / 2);
  const deck1 = [];
  const deck2 = [];
  for (let i = 1; i <= perDeck; i++) {
    deck1.push(`A${String(i).padStart(2, '0')}`);
  }
  for (let i = 1; i <= total - perDeck; i++) {
    deck2.push(`B${String(i).padStart(2, '0')}`);
  }
  return [
    { id: 'deck-1', name: 'Tầng 1 (Giường nằm dưới)', seats: deck1 },
    { id: 'deck-2', name: 'Tầng 2 (Giường nằm trên)', seats: deck2 }
  ];
}

function generateSeatPool(maxSeats = 24, vehicleType = 'COACH_SLEEPER') {
  return buildSeatDecks(maxSeats, vehicleType).flatMap(d => d.seats);
}

function getOccupiedSeatsSet(existingBookings, now = new Date()) {
  const occupied = new Set();
  for (const b of existingBookings || []) {
    if (
      b.status === BookingStatus.CANCELLED ||
      b.status === BookingStatus.REFUNDED ||
      b.status === BookingStatus.HOLD_EXPIRED
    ) {
      continue;
    }
    if (
      b.status === BookingStatus.PENDING_HOLD &&
      new Date(b.holdExpiresAt).getTime() <= now.getTime()
    ) {
      continue;
    }
    for (const seat of b.seatNumbers || []) {
      occupied.add(String(seat).toUpperCase());
    }
  }
  return occupied;
}

function allocateSeatNumbers(existingBookings, requestedSeats, maxSeats, now = new Date(), vehicleType = 'COACH_SLEEPER') {
  const occupied = getOccupiedSeatsSet(existingBookings, now);
  const pool = generateSeatPool(maxSeats, vehicleType);
  const assigned = [];
  for (const seat of pool) {
    if (!occupied.has(seat)) {
      assigned.push(seat);
      if (assigned.length === requestedSeats) break;
    }
  }
  return assigned;
}

function enrichBooking(booking) {
  const rawDeparture = db.data.departures.find(d => d.id === booking.departureId) || null;
  const tour = rawDeparture ? db.data.tours.find(t => t.id === rawDeparture.tourId) || null : null;
  const vType = booking.vehicleType || (rawDeparture ? normalizeVehicleType(null, rawDeparture) : 'COACH_SLEEPER');
  const vehicleInfo = booking.vehicleInfo || (rawDeparture ? buildVehicleSnapshot(rawDeparture, vType) : null);
  const departure = rawDeparture
    ? {
        ...rawDeparture,
        vehicleType: vehicleInfo?.vehicleType || vType,
        vehicleTypeLabel: vehicleInfo?.vehicleTypeLabel || '',
        vehicleName: vehicleInfo?.vehicleName || rawDeparture.vehicleName,
        vehicleCode: vehicleInfo?.vehicleCode || rawDeparture.vehicleCode,
        stationName: vehicleInfo?.stationName || rawDeparture.stationName,
        dropoffStation: vehicleInfo?.dropoffStation || rawDeparture.dropoffStation,
        departureTime: vehicleInfo?.departureTime || rawDeparture.departureTime,
        estimatedArrivalTime: vehicleInfo?.estimatedArrivalTime || rawDeparture.estimatedArrivalTime,
        hasRestStops: vehicleInfo ? vehicleInfo.hasRestStops : true
      }
    : null;

  const payments = (db.data.payments || []).filter(p => p.bookingId === booking.id);
  const assign = (db.data.guideAssignments || []).find(a => a.departureId === booking.departureId);
  const rawGuide = assign ? (db.data.guides || []).find(g => g.id === assign.guideId) : null;
  const guide = rawGuide
    ? {
        id: rawGuide.id,
        code: rawGuide.code,
        fullName: rawGuide.fullName,
        phone: rawGuide.phone,
        rating: rawGuide.rating,
        languages: rawGuide.languages || []
      }
    : null;

  let refundPreview = null;
  if (booking.status === BookingStatus.DEPOSITED || booking.status === BookingStatus.PAID_FULL) {
    if (departure) {
      refundPreview = calculateRefund(
        new Date(departure.departureDate),
        new Date(),
        getPaidAmount(booking),
        false,
        50000
      );
    }
  } else if (booking.status === BookingStatus.PENDING_HOLD) {
    refundPreview = {
      refundAmount: 0,
      refundPercentage: 0,
      reason: 'Đơn đang giữ chỗ chưa thanh toán cọc, huỷ sẽ giải phóng chỗ ngay.'
    };
  }

  return {
    ...booking,
    vehicleType: vType,
    vehicleTypeLabel: vehicleInfo?.vehicleTypeLabel || '',
    vehicleInfo,
    departure,
    tour,
    guide,
    payments,
    refundPreview
  };
}

function expireStaleHoldsInStore() {
  const now = new Date();
  let changed = false;
  for (const b of db.data.bookings || []) {
    if (b.status === BookingStatus.PENDING_HOLD && isHoldExpired(b.holdExpiresAt, now)) {
      b.status = BookingStatus.HOLD_EXPIRED;
      b.updatedAt = now.toISOString();
      changed = true;
    }
  }
  if (changed) db.save();
}

const BookingModel = {
  generateSeatPool,
  buildSeatDecks,
  buildVehicleSnapshot,

  getDepartureSeatMap(departureId, vehicleType = null) {
    db.load();
    expireStaleHoldsInStore();
    const departure = (db.data.departures || []).find(d => d.id === departureId);
    if (!departure) return null;

    const tour = (db.data.tours || []).find(t => t.id === departure.tourId) || null;
    const vType = normalizeVehicleType(vehicleType, departure);
    const vehicleInfo = buildVehicleSnapshot(departure, vType);
    const existingBookings = (db.data.bookings || []).filter(b => b.departureId === departureId);
    const now = new Date();
    const availableSeats = calculateAvailableSeats(departure.maxSeats, existingBookings, now);
    const occupiedSet = getOccupiedSeatsSet(existingBookings, now);
    const decks = buildSeatDecks(departure.maxSeats, vType);

    return {
      departureId: departure.id,
      departureCode: departure.code,
      tourId: departure.tourId,
      tourName: tour?.name || '',
      departureDate: departure.departureDate,
      returnDate: departure.returnDate,
      maxSeats: departure.maxSeats,
      availableSeats,
      occupiedSeats: Array.from(occupiedSet),
      decks,
      ...vehicleInfo
    };
  },

  findAll(filters = {}) {
    db.load();
    expireStaleHoldsInStore();
    let bookings = [...db.data.bookings];

    if (filters.status) {
      bookings = bookings.filter(b => b.status === filters.status);
    }

    if (filters.departureId) {
      bookings = bookings.filter(b => b.departureId === filters.departureId);
    }

    if (filters.userId) {
      bookings = bookings.filter(
        b =>
          b.userId === filters.userId ||
          (filters.userEmail && b.contactEmail && b.contactEmail.toLowerCase() === filters.userEmail.toLowerCase())
      );
    }

    bookings.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());

    return bookings.map(enrichBooking);
  },

  findById(id) {
    db.load();
    expireStaleHoldsInStore();
    const booking = db.data.bookings.find(b => b.id === id || b.bookingCode === id);
    if (!booking) return null;

    return enrichBooking(booking);
  },

  /**
   * Tạo đơn giữ chỗ với kiểm soát đồng thời (Interactive Transaction chống Overbooking & trùng ghế)
   */
  async createHoldBooking(data) {
    return await db.transaction(async store => {
      const departure = store.data.departures.find(d => d.id === data.departureId);
      if (!departure) {
        throw new Error('NOT_FOUND_DEPARTURE');
      }

      const existingBookings = store.data.bookings.filter(b => b.departureId === data.departureId);
      const requestedSeats = (data.adultsCount || 1) + (data.childrenCount || 0);
      const now = new Date();

      const reservation = processSeatReservation({
        maxSeats: departure.maxSeats,
        existingBookings,
        requestedSeats,
        now
      });

      if (!reservation.success) {
        const err = new Error('INSUFFICIENT_SEATS');
        err.availableSeats = reservation.availableSeats;
        throw err;
      }

      const vType = normalizeVehicleType(data.vehicleType, departure);
      const vehicleInfo = buildVehicleSnapshot(departure, vType);
      const validPool = new Set(generateSeatPool(departure.maxSeats, vType));
      const occupiedSet = getOccupiedSeatsSet(existingBookings, now);

      let seatNumbers;
      if (Array.isArray(data.selectedSeats) && data.selectedSeats.length > 0) {
        const cleaned = [...new Set(data.selectedSeats.map(s => String(s).trim().toUpperCase()).filter(Boolean))];
        if (cleaned.length !== requestedSeats) {
          const err = new Error('SEAT_COUNT_MISMATCH');
          err.expected = requestedSeats;
          err.received = cleaned.length;
          throw err;
        }
        const invalid = cleaned.filter(s => !validPool.has(s));
        if (invalid.length > 0) {
          const err = new Error('INVALID_SEAT');
          err.invalidSeats = invalid;
          throw err;
        }
        const conflicts = cleaned.filter(s => occupiedSet.has(s));
        if (conflicts.length > 0) {
          const err = new Error('SEAT_ALREADY_TAKEN');
          err.conflictSeats = conflicts;
          throw err;
        }
        seatNumbers = cleaned;
      } else {
        seatNumbers = allocateSeatNumbers(existingBookings, requestedSeats, departure.maxSeats, now, vType);
      }

      const totalAmount = (data.adultsCount * departure.adultPrice) + ((data.childrenCount || 0) * (departure.childPrice || 0));
      const depositAmount = Math.round(totalAmount * 0.3);
      const remainingAmount = totalAmount - depositAmount;

      const codeSuffix = Math.floor(1000 + Math.random() * 9000);
      const bookingCode = `BK-${new Date().toISOString().slice(2,10).replace(/-/g,'')}-${codeSuffix}`;
      const tour = store.data.tours.find(t => t.id === departure.tourId);

      const newBooking = {
        id: `bk-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        bookingCode,
        userId: data.userId || null,
        departureId: data.departureId,
        adultsCount: data.adultsCount,
        childrenCount: data.childrenCount || 0,
        seatNumbers,
        vehicleType: vType,
        vehicleTypeLabel: vehicleInfo.vehicleTypeLabel,
        vehicleInfo,
        totalAmount,
        depositAmount,
        remainingAmount,
        status: BookingStatus.PENDING_HOLD,
        holdExpiresAt: reservation.holdExpiresAt.toISOString(),
        contactName: data.contactName,
        contactPhone: data.contactPhone,
        contactEmail: data.contactEmail,
        notes: data.notes || '',
        createdAt: now.toISOString()
      };

      store.data.bookings.push(newBooking);

      const routeSummary = vehicleInfo.hasRestStops
        ? `Có ghé trạm · ${vehicleInfo.stationName} → ${vehicleInfo.dropoffStation}`
        : `Chạy thẳng không ghé trạm · ${vehicleInfo.stationName} → ${vehicleInfo.dropoffStation}`;

      store.data.notifications = store.data.notifications || [];
      const holdNotif = BookingModel.buildNotification({
        userId: data.userId || null,
        userEmail: data.contactEmail || '',
        bookingId: newBooking.id,
        bookingCode: newBooking.bookingCode,
        type: 'BOOKING_HOLD',
        title: `Đã giữ ${requestedSeats} chỗ (${seatNumbers.join(', ')}) · ${tour?.name || departure.code}`,
        message: `${vehicleInfo.vehicleTypeLabel} · ${vehicleInfo.vehicleName} (${vehicleInfo.vehicleCode}) · Ghế ${seatNumbers.join(', ')} · ${routeSummary} · Dự kiến đến ${vehicleInfo.estimatedArrivalTime}. Hoàn tất cọc trong 15 phút để xuất vé.`,
        createdAt: now.toISOString()
      });
      store.data.notifications.unshift(holdNotif);

      SupabaseSync.fireAndForget(async () => {
        await SupabaseSync.upsertBooking(newBooking);
        await SupabaseSync.upsertNotification(holdNotif);
      }, 'Supabase Hold Booking');

      return newBooking;
    });
  },

  buildNotification(payload) {
    return {
      id: `notif-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      userId: payload.userId || null,
      userEmail: payload.userEmail || '',
      bookingId: payload.bookingId || null,
      bookingCode: payload.bookingCode || '',
      type: payload.type || 'BOOKING_INFO',
      title: payload.title || 'Thông báo đặt tour',
      message: payload.message || '',
      read: false,
      createdAt: payload.createdAt || new Date().toISOString()
    };
  },

  addNotification(payload) {
    db.load();
    db.data.notifications = db.data.notifications || [];
    const entry = BookingModel.buildNotification(payload);
    db.data.notifications.unshift(entry);
    db.save();
    SupabaseSync.fireAndForget(() => SupabaseSync.upsertNotification(entry), 'Supabase Add Notification');
    return entry;
  },

  getNotifications(user) {
    db.load();
    const list = db.data.notifications || [];
    if (!user) return [];
    const filtered = user.role === 'ADMIN' || user.role === 'OPERATOR'
      ? list
      : list.filter(
          n =>
            n.userId === user.id ||
            (user.email && n.userEmail && n.userEmail.toLowerCase() === user.email.toLowerCase())
        );
    return filtered.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  markNotificationsRead(user, bookingCode = null) {
    db.load();
    const isStaff = user?.role === 'ADMIN' || user?.role === 'OPERATOR';
    let updated = 0;
    const touched = [];
    for (const n of db.data.notifications || []) {
      const owns =
        isStaff ||
        n.userId === user?.id ||
        (user?.email && n.userEmail && n.userEmail.toLowerCase() === user.email.toLowerCase());
      if (!owns) continue;
      if (!bookingCode || n.bookingCode === bookingCode) {
        if (!n.read) {
          n.read = true;
          updated++;
          touched.push(n);
        }
      }
    }
    if (updated > 0) {
      db.save();
      SupabaseSync.fireAndForget(async () => {
        for (const item of touched) {
          await SupabaseSync.upsertNotification(item);
        }
      }, 'Supabase Read Notifications');
    }
    return updated;
  },

  updateStatus(id, newStatus) {
    db.load();
    const booking = db.data.bookings.find(b => b.id === id);
    if (booking) {
      booking.status = newStatus;
      booking.updatedAt = new Date().toISOString();
      db.save();
      SupabaseSync.fireAndForget(() => SupabaseSync.upsertBooking(booking), 'Supabase Booking Status');
    }
    return booking;
  }
};

module.exports = BookingModel;

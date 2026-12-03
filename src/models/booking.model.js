/**
 * Model Quản lý Đặt Chỗ & Giữ Chỗ (Booking Model)
 */

const db = require('../config/database');
const { calculateAvailableSeats, processSeatReservation, BookingStatus } = require('../services/booking.service');

const BookingModel = {
  findAll(filters = {}) {
    db.load();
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

    // Gắn kèm thông tin Tour và Lịch trình
    return bookings.map(b => {
      const departure = db.data.departures.find(d => d.id === b.departureId);
      const tour = departure ? db.data.tours.find(t => t.id === departure.tourId) : null;
      return {
        ...b,
        departure,
        tour
      };
    });
  },

  findById(id) {
    db.load();
    const booking = db.data.bookings.find(b => b.id === id || b.bookingCode === id);
    if (!booking) return null;

    const departure = db.data.departures.find(d => d.id === booking.departureId);
    const tour = departure ? db.data.tours.find(t => t.id === departure.tourId) : null;
    const payments = db.data.payments.filter(p => p.bookingId === booking.id);

    return {
      ...booking,
      departure,
      tour,
      payments
    };
  },

  /**
   * Tạo đơn giữ chỗ với kiểm soát đồng thời (Interactive Transaction chống Overbooking)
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

      const totalAmount = (data.adultsCount * departure.adultPrice) + ((data.childrenCount || 0) * (departure.childPrice || 0));
      const depositAmount = Math.round(totalAmount * 0.3);
      const remainingAmount = totalAmount - depositAmount;

      const codeSuffix = Math.floor(1000 + Math.random() * 9000);
      const bookingCode = `BK-${new Date().toISOString().slice(2,10).replace(/-/g,'')}-${codeSuffix}`;

      const newBooking = {
        id: `bk-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        bookingCode,
        userId: data.userId || null,
        departureId: data.departureId,
        adultsCount: data.adultsCount,
        childrenCount: data.childrenCount || 0,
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
      return newBooking;
    });
  },

  updateStatus(id, newStatus) {
    db.load();
    const booking = db.data.bookings.find(b => b.id === id);
    if (booking) {
      booking.status = newStatus;
      booking.updatedAt = new Date().toISOString();
      db.save();
    }
    return booking;
  }
};

module.exports = BookingModel;

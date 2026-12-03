/**
 * Dịch vụ xử lý nghiệp vụ đặt chỗ & kiểm soát đồng thời (BR-01, BR-02) (JavaScript Runtime)
 */

const BookingStatus = {
  PENDING_HOLD: 'PENDING_HOLD',
  DEPOSITED: 'DEPOSITED',
  PAID_FULL: 'PAID_FULL',
  HOLD_EXPIRED: 'HOLD_EXPIRED',
  CANCELLED: 'CANCELLED',
  REFUNDED: 'REFUNDED'
};

function calculateAvailableSeats(maxSeats, bookings, now = new Date()) {
  let occupiedSeats = 0;

  for (const booking of bookings) {
    if (
      booking.status === BookingStatus.CANCELLED ||
      booking.status === BookingStatus.REFUNDED ||
      booking.status === BookingStatus.HOLD_EXPIRED
    ) {
      continue;
    }

    const expMs = new Date(booking.holdExpiresAt).getTime();
    if (
      booking.status === BookingStatus.PENDING_HOLD &&
      expMs <= now.getTime()
    ) {
      continue;
    }

    occupiedSeats += (booking.adultsCount || 0) + (booking.childrenCount || 0);
  }

  return Math.max(0, maxSeats - occupiedSeats);
}

function isHoldExpired(holdExpiresAt, checkTime = new Date()) {
  return new Date(checkTime).getTime() > new Date(holdExpiresAt).getTime();
}

function expirePendingHolds(bookings, currentTime = new Date()) {
  return bookings.map(b => {
    if (b.status === BookingStatus.PENDING_HOLD && isHoldExpired(b.holdExpiresAt, currentTime)) {
      return { ...b, status: BookingStatus.HOLD_EXPIRED };
    }
    return b;
  });
}

function processSeatReservation(params) {
  const now = params.now || new Date();
  const availableSeats = calculateAvailableSeats(params.maxSeats, params.existingBookings, now);

  if (availableSeats < params.requestedSeats) {
    return {
      success: false,
      errorCode: 'INSUFFICIENT_SEATS',
      availableSeats
    };
  }

  const holdExpiresAt = new Date(now.getTime() + 15 * 60 * 1000);

  return {
    success: true,
    bookingStatus: BookingStatus.PENDING_HOLD,
    holdExpiresAt
  };
}

module.exports = {
  BookingStatus,
  calculateAvailableSeats,
  isHoldExpired,
  expirePendingHolds,
  processSeatReservation
};

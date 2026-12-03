/**
 * Dịch vụ xử lý nghiệp vụ đặt chỗ & kiểm soát đồng thời (BR-01, BR-02)
 */

export enum BookingStatus {
  PENDING_HOLD = 'PENDING_HOLD',
  DEPOSITED = 'DEPOSITED',
  PAID_FULL = 'PAID_FULL',
  HOLD_EXPIRED = 'HOLD_EXPIRED',
  CANCELLED = 'CANCELLED',
  REFUNDED = 'REFUNDED'
}

export interface BookingEntity {
  id: string;
  adultsCount: number;
  childrenCount: number;
  status: BookingStatus;
  holdExpiresAt: Date;
}

/**
 * Tính số chỗ trống khả dụng theo thời gian thực (BR-01)
 * Loại trừ các đơn CANCELLED, REFUNDED, HOLD_EXPIRED và đơn PENDING_HOLD đã quá 15 phút
 */
export function calculateAvailableSeats(
  maxSeats: number,
  bookings: BookingEntity[],
  now: Date = new Date()
): number {
  let occupiedSeats = 0;

  for (const booking of bookings) {
    if (
      booking.status === BookingStatus.CANCELLED ||
      booking.status === BookingStatus.REFUNDED ||
      booking.status === BookingStatus.HOLD_EXPIRED
    ) {
      continue;
    }

    // Nếu đang là PENDING_HOLD mà đã quá hạn -> Bỏ qua (Lazy Auto-Release)
    if (
      booking.status === BookingStatus.PENDING_HOLD &&
      new Date(booking.holdExpiresAt).getTime() <= now.getTime()
    ) {
      continue;
    }

    // Các đơn còn lại (DEPOSITED, PAID_FULL hoặc PENDING_HOLD còn hạn) đều chiếm chỗ
    occupiedSeats += (booking.adultsCount || 0) + (booking.childrenCount || 0);
  }

  return Math.max(0, maxSeats - occupiedSeats);
}

/**
 * Kiểm tra xem đơn giữ chỗ đã quá hạn 15 phút hay chưa
 */
export function isHoldExpired(holdExpiresAt: Date | string, checkTime: Date = new Date()): boolean {
  return checkTime.getTime() > new Date(holdExpiresAt).getTime();
}

/**
 * Quét danh sách booking và cập nhật trạng thái HOLD_EXPIRED cho các đơn quá hạn
 */
export function expirePendingHolds(
  bookings: BookingEntity[],
  currentTime: Date = new Date()
): BookingEntity[] {
  return bookings.map(b => {
    if (b.status === BookingStatus.PENDING_HOLD && isHoldExpired(b.holdExpiresAt, currentTime)) {
      return { ...b, status: BookingStatus.HOLD_EXPIRED };
    }
    return b;
  });
}

export interface ReservationParams {
  maxSeats: number;
  existingBookings: BookingEntity[];
  requestedSeats: number;
  now?: Date;
}

export interface ReservationResult {
  success: boolean;
  errorCode?: string;
  availableSeats?: number;
  bookingStatus?: BookingStatus;
  holdExpiresAt?: Date;
}

/**
 * Xử lý giữ chỗ với kiểm soát đồng thời chống bán vượt (Zero Overbooking)
 */
export function processSeatReservation(params: ReservationParams): ReservationResult {
  const now = params.now || new Date();
  const availableSeats = calculateAvailableSeats(params.maxSeats, params.existingBookings, now);

  if (availableSeats < params.requestedSeats) {
    return {
      success: false,
      errorCode: 'INSUFFICIENT_SEATS',
      availableSeats
    };
  }

  // Khóa giữ chỗ trong 15 phút
  const holdExpiresAt = new Date(now.getTime() + 15 * 60 * 1000);

  return {
    success: true,
    bookingStatus: BookingStatus.PENDING_HOLD,
    holdExpiresAt
  };
}

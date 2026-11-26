import { describe, it, expect } from 'vitest';
import { calculateAvailableSeats, BookingStatus } from '../../src/services/booking.service';

/**
 * AC-02: Kiểm thử tính toán số chỗ trống theo thời gian thực (BR-01)
 */
describe('AC-02: Real-time Available Seats Calculation (BR-01)', () => {
  const maxSeats = 20;
  const now = new Date('2026-11-25T10:00:00Z');

  it('Lịch khởi hành chưa có ai đặt: Số chỗ còn lại = maxSeats', () => {
    const bookings: any[] = [];
    const available = calculateAvailableSeats(maxSeats, bookings, now);
    expect(available).toBe(20);
  });

  it('Tính chính xác chỗ bị chiếm bởi các đơn PENDING_HOLD (còn hạn), DEPOSITED, PAID_FULL', () => {
    const bookings = [
      {
        id: 'bk-1',
        adultsCount: 2,
        childrenCount: 1, // 3 chỗ
        status: BookingStatus.DEPOSITED,
        holdExpiresAt: new Date('2026-11-25T09:15:00Z')
      },
      {
        id: 'bk-2',
        adultsCount: 4,
        childrenCount: 0, // 4 chỗ
        status: BookingStatus.PAID_FULL,
        holdExpiresAt: new Date('2026-11-25T08:15:00Z')
      },
      {
        id: 'bk-3',
        adultsCount: 2,
        childrenCount: 0, // 2 chỗ đang giữ (hạn đến 10:10, hiện tại là 10:00 -> còn hạn)
        status: BookingStatus.PENDING_HOLD,
        holdExpiresAt: new Date('2026-11-25T10:10:00Z')
      }
    ];

    // Tổng số chỗ bị chiếm = 3 + 4 + 2 = 9 chỗ
    // Số chỗ còn lại = 20 - 9 = 11 chỗ
    const available = calculateAvailableSeats(maxSeats, bookings, now);
    expect(available).toBe(11);
  });

  it('Không tính các đơn PENDING_HOLD đã quá hạn 15 phút (Lazy Auto-Release)', () => {
    const bookings = [
      {
        id: 'bk-1',
        adultsCount: 3,
        childrenCount: 0, // 3 chỗ
        status: BookingStatus.DEPOSITED,
        holdExpiresAt: new Date('2026-11-25T09:15:00Z')
      },
      {
        id: 'bk-expired',
        adultsCount: 5,
        childrenCount: 0, // 5 chỗ nhưng hạn là 09:45, hiện tại là 10:00 -> ĐÃ HẾT HẠN
        status: BookingStatus.PENDING_HOLD,
        holdExpiresAt: new Date('2026-11-25T09:45:00Z')
      }
    ];

    // Chỉ tính 3 chỗ của đơn DEPOSITED
    // Số chỗ còn lại = 20 - 3 = 17 chỗ
    const available = calculateAvailableSeats(maxSeats, bookings, now);
    expect(available).toBe(17);
  });

  it('Không tính các đơn CANCELLED, HOLD_EXPIRED hoặc REFUNDED', () => {
    const bookings = [
      {
        id: 'bk-1',
        adultsCount: 2,
        childrenCount: 0,
        status: BookingStatus.DEPOSITED,
        holdExpiresAt: new Date('2026-11-25T09:00:00Z')
      },
      {
        id: 'bk-2',
        adultsCount: 4,
        childrenCount: 0,
        status: BookingStatus.CANCELLED,
        holdExpiresAt: new Date('2026-11-25T09:00:00Z')
      },
      {
        id: 'bk-3',
        adultsCount: 3,
        childrenCount: 0,
        status: BookingStatus.HOLD_EXPIRED,
        holdExpiresAt: new Date('2026-11-25T09:00:00Z')
      },
      {
        id: 'bk-4',
        adultsCount: 2,
        childrenCount: 0,
        status: BookingStatus.REFUNDED,
        holdExpiresAt: new Date('2026-11-25T09:00:00Z')
      }
    ];

    // Chỉ có bk-1 (2 chỗ) bị chiếm
    // Số chỗ còn lại = 20 - 2 = 18 chỗ
    const available = calculateAvailableSeats(maxSeats, bookings, now);
    expect(available).toBe(18);
  });

  it('Khi chuyến đã kín chỗ: Số chỗ còn lại = 0', () => {
    const bookings = [
      {
        id: 'bk-1',
        adultsCount: 20,
        childrenCount: 0,
        status: BookingStatus.DEPOSITED,
        holdExpiresAt: new Date('2026-11-25T09:00:00Z')
      }
    ];

    const available = calculateAvailableSeats(maxSeats, bookings, now);
    expect(available).toBe(0);
  });
});

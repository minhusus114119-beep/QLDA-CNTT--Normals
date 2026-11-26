import { describe, it, expect } from 'vitest';
import { isHoldExpired, expirePendingHolds, BookingStatus } from '../../src/services/booking.service';

/**
 * AC-04: Kiểm thử vòng đời giữ chỗ 15 phút & tự động nhả chỗ (BR-02)
 */
describe('AC-04: 15-Minute Hold Lifecycle & Auto-Release (BR-02)', () => {
  const createdAt = new Date('2026-11-25T10:00:00Z');
  // Hạn giữ chỗ = 10:00 + 15 phút = 10:15
  const holdExpiresAt = new Date('2026-11-25T10:15:00Z');

  it('Trong vòng 15 phút: Giữ chỗ còn hiệu lực', () => {
    // Thời điểm kiểm tra: 10:08 (sau 8 phút)
    const checkTime = new Date('2026-11-25T10:08:00Z');
    expect(isHoldExpired(holdExpiresAt, checkTime)).toBe(false);
  });

  it('Đúng 15 phút: Giữ chỗ vẫn được tính là hợp lệ đến tích tắc cuối cùng', () => {
    const checkTime = new Date('2026-11-25T10:15:00Z');
    expect(isHoldExpired(holdExpiresAt, checkTime)).toBe(false);
  });

  it('Quá 15 phút 1 giây: Giữ chỗ hết hạn', () => {
    // Thời điểm kiểm tra: 10:15:01
    const checkTime = new Date('2026-11-25T10:15:01Z');
    expect(isHoldExpired(holdExpiresAt, checkTime)).toBe(true);
  });

  it('Hàm quét định kỳ (Cron/Sweep): Chuyển trạng thái các đơn quá hạn sang HOLD_EXPIRED', () => {
    const bookings = [
      {
        id: 'bk-valid',
        status: BookingStatus.PENDING_HOLD,
        holdExpiresAt: new Date('2026-11-25T10:20:00Z') // Còn hạn
      },
      {
        id: 'bk-expired',
        status: BookingStatus.PENDING_HOLD,
        holdExpiresAt: new Date('2026-11-25T10:10:00Z') // Quá hạn lúc 10:15
      },
      {
        id: 'bk-deposited',
        status: BookingStatus.DEPOSITED,
        holdExpiresAt: new Date('2026-11-25T10:05:00Z') // Đã cọc thành công, không được đổi
      }
    ];

    const currentTime = new Date('2026-11-25T10:16:00Z');
    const updatedBookings = expirePendingHolds(bookings, currentTime);

    const validBooking = updatedBookings.find(b => b.id === 'bk-valid');
    const expiredBooking = updatedBookings.find(b => b.id === 'bk-expired');
    const depositedBooking = updatedBookings.find(b => b.id === 'bk-deposited');

    expect(validBooking?.status).toBe(BookingStatus.PENDING_HOLD);
    expect(expiredBooking?.status).toBe(BookingStatus.HOLD_EXPIRED);
    expect(depositedBooking?.status).toBe(BookingStatus.DEPOSITED);
  });
});

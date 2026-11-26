import { describe, it, expect } from 'vitest';
import { processSeatReservation, BookingStatus } from '../../src/services/booking.service';

/**
 * AC-03: Kiểm thử cơ chế phòng vệ chống bán vượt chỗ (Zero Overbooking)
 */
describe('AC-03: Zero Overbooking Concurrency Control (BR-01)', () => {
  it('Từ chối giao dịch nếu số chỗ yêu cầu vượt quá số chỗ còn lại', () => {
    const maxSeats = 10;
    const existingBookings = [
      {
        id: 'bk-1',
        adultsCount: 7,
        childrenCount: 0,
        status: BookingStatus.DEPOSITED,
        holdExpiresAt: new Date()
      }
    ];

    // Chỗ còn lại là 3
    // Khách yêu cầu 4 chỗ -> Phải bị từ chối
    const now = new Date();
    const result = processSeatReservation({
      maxSeats,
      existingBookings,
      requestedSeats: 4,
      now
    });

    expect(result.success).toBe(false);
    expect(result.errorCode).toBe('INSUFFICIENT_SEATS');
    expect(result.availableSeats).toBe(3);
  });

  it('Cho phép giao dịch thành công khi số chỗ yêu cầu nhỏ hơn hoặc bằng số chỗ còn lại', () => {
    const maxSeats = 10;
    const existingBookings = [
      {
        id: 'bk-1',
        adultsCount: 7,
        childrenCount: 0,
        status: BookingStatus.DEPOSITED,
        holdExpiresAt: new Date()
      }
    ];

    // Chỗ còn lại là 3
    // Khách yêu cầu đúng 3 chỗ -> Thành công
    const now = new Date();
    const result = processSeatReservation({
      maxSeats,
      existingBookings,
      requestedSeats: 3,
      now
    });

    expect(result.success).toBe(true);
    expect(result.bookingStatus).toBe(BookingStatus.PENDING_HOLD);
    expect(result.holdExpiresAt.getTime()).toBeGreaterThan(now.getTime());
  });

  it('Hai giao dịch đồng thời cạnh tranh những chỗ cuối cùng: Chỉ 1 giao dịch thành công', () => {
    const maxSeats = 5;
    let currentBookings: any[] = [];
    const now = new Date();

    // Giả lập 2 requests đồng thời: Request A muốn 3 chỗ, Request B muốn 3 chỗ (tổng 6 > 5)
    // Request A xử lý trước
    const resA = processSeatReservation({
      maxSeats,
      existingBookings: currentBookings,
      requestedSeats: 3,
      now
    });
    expect(resA.success).toBe(true);

    // Cập nhật bản ghi booking A vào danh sách (đang giữ chỗ)
    currentBookings.push({
      id: 'bk-a',
      adultsCount: 3,
      childrenCount: 0,
      status: BookingStatus.PENDING_HOLD,
      holdExpiresAt: resA.holdExpiresAt
    });

    // Request B xử lý ngay sau đó
    const resB = processSeatReservation({
      maxSeats,
      existingBookings: currentBookings,
      requestedSeats: 3,
      now
    });

    // Request B bắt buộc phải bị từ chối
    expect(resB.success).toBe(false);
    expect(resB.errorCode).toBe('INSUFFICIENT_SEATS');
    expect(resB.availableSeats).toBe(2); // Chỉ còn 2 chỗ trống
  });
});

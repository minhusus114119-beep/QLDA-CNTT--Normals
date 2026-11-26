import { describe, it, expect } from 'vitest';
import { calculateRefund } from '../../src/services/refund.service';

/**
 * AC-06: Kiểm thử giải thuật tính tiền hoàn khi hủy tour theo BR-03
 */
describe('AC-06: Refund Policy Engine (BR-03)', () => {
  const adultPrice = 3000000;
  const totalPaid = adultPrice * 2; // 6,000,000 VND
  const departureDate = new Date('2026-12-25T08:00:00Z');

  describe('Trường hợp 1: Khách hàng chủ động yêu cầu hủy tour', () => {
    it('Hủy trước trên 15 ngày (> 15 ngày): Hoàn 100% tiền đã trả trừ phí cổng thanh toán', () => {
      // Ngày hủy: 2026-12-05 (trước 20 ngày)
      const cancelDate = new Date('2026-12-05T08:00:00Z');
      const gatewayFee = 50000;

      const result = calculateRefund(departureDate, cancelDate, totalPaid, false, gatewayFee);

      expect(result.refundPercentage).toBe(100);
      expect(result.refundAmount).toBe(totalPaid - gatewayFee); // 5,950,000 VND
    });

    it('Hủy từ 8 đến 15 ngày trước ngày đi: Hoàn 70% tổng tiền đã trả', () => {
      // Ngày hủy: 2026-12-15 (trước 10 ngày)
      const cancelDate = new Date('2026-12-15T08:00:00Z');

      const result = calculateRefund(departureDate, cancelDate, totalPaid, false);

      expect(result.refundPercentage).toBe(70);
      expect(result.refundAmount).toBe(Math.round(totalPaid * 0.7)); // 4,200,000 VND
    });

    it('Hủy từ 3 đến 7 ngày trước ngày đi: Hoàn 30% tổng tiền đã trả', () => {
      // Ngày hủy: 2026-12-20 (trước 5 ngày)
      const cancelDate = new Date('2026-12-20T08:00:00Z');

      const result = calculateRefund(departureDate, cancelDate, totalPaid, false);

      expect(result.refundPercentage).toBe(30);
      expect(result.refundAmount).toBe(Math.round(totalPaid * 0.3)); // 1,800,000 VND
    });

    it('Hủy dưới 3 ngày hoặc không đến (No-show): Hoàn 0%', () => {
      // Ngày hủy: 2026-12-23 (trước 2 ngày)
      const cancelDate = new Date('2026-12-23T08:00:00Z');

      const result = calculateRefund(departureDate, cancelDate, totalPaid, false);

      expect(result.refundPercentage).toBe(0);
      expect(result.refundAmount).toBe(0);
    });

    it('Hủy đúng ngày khởi hành: Hoàn 0%', () => {
      const cancelDate = new Date('2026-12-25T06:00:00Z');

      const result = calculateRefund(departureDate, cancelDate, totalPaid, false);

      expect(result.refundPercentage).toBe(0);
      expect(result.refundAmount).toBe(0);
    });
  });

  describe('Trường hợp 2: Công ty hủy do không đủ số khách tối thiểu (min_seats)', () => {
    it('Phải hoàn lại 100% toàn bộ số tiền khách đã thanh toán, không trừ bất kỳ phí gì', () => {
      // Hủy sát ngày (trước 4 ngày) nhưng do lỗi công ty không đủ đoàn
      const cancelDate = new Date('2026-12-21T08:00:00Z');

      const result = calculateRefund(departureDate, cancelDate, totalPaid, true);

      expect(result.refundPercentage).toBe(100);
      expect(result.refundAmount).toBe(totalPaid); // 6,000,000 VND đầy đủ
    });
  });
});

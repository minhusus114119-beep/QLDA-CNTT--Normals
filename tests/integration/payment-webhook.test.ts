import { describe, it, expect } from 'vitest';
import { handlePaymentWebhook, verifyWebhookSignature } from '../../src/services/payment.service';
import { BookingStatus } from '../../src/services/booking.service';

/**
 * AC-05: Kiểm thử Webhook Thanh Toán, Chữ Ký HMAC & Idempotency
 */
describe('AC-05: Payment Webhook, HMAC Signature & Idempotency', () => {
  const webhookSecret = 'test_secret_key_12345';

  it('Từ chối Webhook nếu chữ ký (Checksum/Signature) không khớp', () => {
    const payload = {
      orderId: 'BK-20261125-001',
      transactionId: 'TXN-998877',
      amount: 1500000,
      status: 'PAID'
    };
    const invalidSignature = 'invalid_signature_hash_here';

    const isValid = verifyWebhookSignature(payload, invalidSignature, webhookSecret);
    expect(isValid).toBe(false);
  });

  it('Chấp nhận Webhook khi chữ ký số hợp lệ và chuyển trạng thái đơn sang DEPOSITED', () => {
    const booking = {
      id: 'bk-01',
      bookingCode: 'BK-20261125-001',
      depositAmount: 1500000,
      status: BookingStatus.PENDING_HOLD,
      holdExpiresAt: new Date(Date.now() + 10 * 60 * 1000) // Còn 10 phút
    };

    const webhookData = {
      orderId: 'BK-20261125-001',
      transactionId: 'TXN-998877',
      amount: 1500000,
      status: 'PAID'
    };

    const result = handlePaymentWebhook(booking, webhookData, []);
    expect(result.success).toBe(true);
    expect(result.updatedBookingStatus).toBe(BookingStatus.DEPOSITED);
    expect(result.isNewTransaction).toBe(true);
  });

  it('Idempotency: Gửi lại Webhook trùng lặp không được xử lý hoặc cộng tiền lần 2', () => {
    const booking = {
      id: 'bk-01',
      bookingCode: 'BK-20261125-001',
      depositAmount: 1500000,
      status: BookingStatus.DEPOSITED, // Đã được cọc từ trước
      holdExpiresAt: new Date()
    };

    const existingTransactions = [
      {
        transactionId: 'TXN-998877',
        bookingId: 'bk-01',
        amount: 1500000
      }
    ];

    const duplicateWebhookData = {
      orderId: 'BK-20261125-001',
      transactionId: 'TXN-998877', // Trùng mã giao dịch
      amount: 1500000,
      status: 'PAID'
    };

    const result = handlePaymentWebhook(booking, duplicateWebhookData, existingTransactions);
    expect(result.success).toBe(true);
    expect(result.isIdempotentDuplicate).toBe(true);
    expect(result.isNewTransaction).toBe(false);
  });
});

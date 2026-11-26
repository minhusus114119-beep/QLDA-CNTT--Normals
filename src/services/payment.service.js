const { BookingStatus } = require('./booking.service');
const crypto = require('crypto');

/**
 * Dịch vụ xác thực chữ ký Webhook và xử lý thanh toán Idempotent (AC-05) (JavaScript Runtime)
 */

function verifyWebhookSignature(payload, signature, secret) {
  try {
    const dataString = JSON.stringify(payload);
    const expectedSignature = crypto.createHmac('sha256', secret).update(dataString).digest('hex');
    return signature === expectedSignature;
  } catch {
    return false;
  }
}

function handlePaymentWebhook(booking, webhookData, existingTransactions) {
  // 1. Kiểm tra tính Idempotent
  const isDuplicate = existingTransactions.some(t => t.transactionId === webhookData.transactionId);
  if (isDuplicate) {
    return {
      success: true,
      isIdempotentDuplicate: true,
      isNewTransaction: false
    };
  }

  // 2. Cập nhật trạng thái Booking
  return {
    success: true,
    updatedBookingStatus: BookingStatus.DEPOSITED,
    isNewTransaction: true
  };
}

module.exports = { verifyWebhookSignature, handlePaymentWebhook };

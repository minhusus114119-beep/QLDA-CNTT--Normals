import { BookingStatus } from './booking.service';
import crypto from 'crypto';

/**
 * Dịch vụ xác thực chữ ký Webhook và xử lý thanh toán Idempotent (AC-05)
 */

export function verifyWebhookSignature(payload: any, signature: string, secret: string): boolean {
  try {
    const dataString = JSON.stringify(payload);
    const expectedSignature = crypto.createHmac('sha256', secret).update(dataString).digest('hex');
    return signature === expectedSignature;
  } catch {
    return false;
  }
}

export interface WebhookPayload {
  orderId: string;
  transactionId: string;
  amount: number;
  status: string;
}

export interface PaymentTransaction {
  transactionId: string;
  bookingId: string;
  amount: number;
}

export interface WebhookResult {
  success: boolean;
  updatedBookingStatus?: BookingStatus;
  isNewTransaction: boolean;
  isIdempotentDuplicate?: boolean;
}

export function handlePaymentWebhook(
  booking: any,
  webhookData: WebhookPayload,
  existingTransactions: PaymentTransaction[]
): WebhookResult {
  // 1. Kiểm tra tính Idempotent: Nếu transactionId đã xử lý trước đó thì bỏ qua
  const isDuplicate = existingTransactions.some(t => t.transactionId === webhookData.transactionId);
  if (isDuplicate) {
    return {
      success: true,
      isIdempotentDuplicate: true,
      isNewTransaction: false
    };
  }

  // 2. Ghi nhận giao dịch và cập nhật trạng thái Booking
  return {
    success: true,
    updatedBookingStatus: BookingStatus.DEPOSITED,
    isNewTransaction: true
  };
}

/**
 * Dịch vụ Gửi Email & Thông Báo Tự Động (Email Notification Service - FR-14)
 */

const db = require('../config/database');

const EmailService = {
  sendBookingConfirmation(booking, paymentType = 'DEPOSIT') {
    db.load();
    if (!db.data.emailLogs) db.data.emailLogs = [];

    const subject =
      paymentType === 'REMAINING'
        ? `[Mây Travel] Xác nhận hoàn tất thanh toán đơn ${booking.bookingCode}`
        : `[Mây Travel] Xác nhận đặt cọc thành công đơn ${booking.bookingCode}`;

    const entry = {
      id: `mail-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      to: booking.contactEmail || 'customer@maytravel.vn',
      subject,
      bookingCode: booking.bookingCode,
      type: paymentType,
      sentAt: new Date().toISOString()
    };

    db.data.emailLogs.push(entry);
    db.save();
    return entry;
  },

  sendRefundOrCancellationNotice(booking, refundResult) {
    db.load();
    if (!db.data.emailLogs) db.data.emailLogs = [];

    const entry = {
      id: `mail-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      to: booking.contactEmail || 'customer@maytravel.vn',
      subject: `[Mây Travel] Thông báo huỷ tour & hoàn tiền đơn ${booking.bookingCode}`,
      bookingCode: booking.bookingCode,
      refundAmount: refundResult.refundAmount,
      sentAt: new Date().toISOString()
    };

    db.data.emailLogs.push(entry);
    db.save();
    return entry;
  }
};

module.exports = EmailService;

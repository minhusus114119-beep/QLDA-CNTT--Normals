/**
 * Controller Thanh Toán & Webhook (Payment Controller)
 */

const db = require('../config/database');
const env = require('../config/env');
const BookingModel = require('../models/booking.model');
const { BookingStatus } = require('../services/booking.service');
const { verifyWebhookSignature, handlePaymentWebhook } = require('../services/payment.service');

const PaymentController = {
  createCheckout(req, res) {
    try {
      const { booking_code, payment_type = 'DEPOSIT' } = req.body;
      const booking = BookingModel.findById(booking_code);

      if (!booking) {
        return res.status(404).json({ status: 'error', message: 'Không tìm thấy đơn đặt tour.' });
      }

      const amount = payment_type === 'DEPOSIT' ? booking.depositAmount : booking.remainingAmount;
      const orderId = booking.bookingCode;

      // Sinh URL sandbox giả lập PayOS/VNPay
      const checkoutUrl = `/sandbox-pay.html?orderId=${orderId}&amount=${amount}&type=${payment_type}`;

      return res.json({
        status: 'success',
        data: {
          order_id: orderId,
          amount,
          payment_type,
          checkout_url: checkoutUrl,
          qr_code: `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=PAYOS_DEMO_${orderId}_${amount}`
        }
      });
    } catch (err) {
      return res.status(500).json({ status: 'error', message: err.message });
    }
  },

  webhook(req, res) {
    try {
      const payload = req.body;
      const signature = req.headers['x-signature'] || 'demo_signature';

      // 1. Xác thực chữ ký nếu không phải demo
      if (signature !== 'demo_signature') {
        const isValid = verifyWebhookSignature(payload, signature, env.WEBHOOK_SECRET);
        if (!isValid) {
          return res.status(403).json({ status: 'error', message: 'Chữ ký không hợp lệ' });
        }
      }

      const booking = BookingModel.findById(payload.orderId || payload.order_id);
      if (!booking) {
        return res.status(404).json({ status: 'error', message: 'Booking không tồn tại' });
      }

      db.load();
      const existingTransactions = db.data.payments;

      const result = handlePaymentWebhook(booking, {
        orderId: payload.orderId || payload.order_id,
        transactionId: payload.transactionId || `TXN-${Date.now()}`,
        amount: payload.amount,
        status: payload.status || 'PAID'
      }, existingTransactions);

      if (result.isNewTransaction) {
        // Cập nhật trạng thái
        BookingModel.updateStatus(booking.id, BookingStatus.DEPOSITED);

        // Lưu giao dịch
        db.data.payments.push({
          id: `pay-${Date.now()}`,
          bookingId: booking.id,
          transactionId: payload.transactionId || `TXN-${Date.now()}`,
          paymentType: 'DEPOSIT',
          gateway: 'PAYOS',
          amount: payload.amount,
          status: 'SUCCESS',
          createdAt: new Date().toISOString()
        });
        db.save();
      }

      return res.json({
        status: 'success',
        message: 'Webhook processed successfully',
        data: result
      });
    } catch (err) {
      return res.status(500).json({ status: 'error', message: err.message });
    }
  }
};

module.exports = PaymentController;

/**
 * Controller Thanh Toán & Webhook (Payment Controller)
 * Hỗ trợ: Thanh toán cọc 30%, Thanh toán phần còn lại 70%, Chữ ký HMAC, Idempotency, Hoàn tiền nếu hết chỗ muộn
 */

const db = require('../config/database');
const env = require('../config/env');
const BookingModel = require('../models/booking.model');
const TourModel = require('../models/tour.model');
const EmailService = require('../services/email.service');
const { BookingStatus } = require('../services/booking.service');
const { verifyWebhookSignature, handlePaymentWebhook } = require('../services/payment.service');
const SupabaseSync = require('../services/supabase-sync.service');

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

      // 1. Xác thực chữ ký nếu không phải chế độ demo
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
      const existingTransactions = db.data.payments || [];
      const txnId = payload.transactionId || `TXN-${Date.now()}`;
      const paymentType = payload.paymentType || payload.payment_type || (booking.status === BookingStatus.DEPOSITED ? 'REMAINING' : 'DEPOSIT');

      const result = handlePaymentWebhook(
        booking,
        {
          orderId: payload.orderId || payload.order_id,
          transactionId: txnId,
          amount: payload.amount,
          status: payload.status || 'PAID'
        },
        existingTransactions
      );

      if (result.isNewTransaction) {
        let nextStatus = paymentType === 'REMAINING' ? BookingStatus.PAID_FULL : BookingStatus.DEPOSITED;

        // Xử lý Edge Case: Thanh toán muộn sau khi giữ chỗ đã hết hạn (HOLD_EXPIRED)
        if (booking.status === BookingStatus.HOLD_EXPIRED) {
          const dep = TourModel.findDepartureById(booking.departureId);
          const needed = (booking.adultsCount || 0) + (booking.childrenCount || 0);
          if (!dep || dep.availableSeats < needed) {
            nextStatus = BookingStatus.REFUNDED;
            result.autoRefundedDueToLatePayment = true;
          }
        }

        BookingModel.updateStatus(booking.id, nextStatus);
        result.updatedBookingStatus = nextStatus;

        db.load();
        const newPayment = {
          id: `pay-${Date.now()}`,
          bookingId: booking.id,
          transactionId: txnId,
          paymentType: nextStatus === BookingStatus.REFUNDED ? 'REFUND' : paymentType,
          gateway: payload.gateway || 'PAYOS',
          amount: payload.amount,
          status: 'SUCCESS',
          createdAt: new Date().toISOString()
        };
        db.data.payments.push(newPayment);

        db.save();
        SupabaseSync.fireAndForget(() => SupabaseSync.upsertPayment(newPayment), 'Supabase Payment Webhook');

        const dep = booking.departure || TourModel.findDepartureById(booking.departureId);
        const vInfo = booking.vehicleInfo || {};
        const vLabel = vInfo.vehicleTypeLabel || dep?.vehicleTypeLabel || '';
        const tourName = booking.tour?.name || 'Tour du lịch Mây';
        const seatLabel = (booking.seatNumbers || []).length ? `Ghế ${booking.seatNumbers.join(', ')}` : `${(booking.adultsCount || 0) + (booking.childrenCount || 0)} khách`;
        const routeNote = vInfo.hasRestStops === false
          ? `Chạy thẳng không ghé trạm · ${vInfo.stationName || dep?.stationName || ''} → ${vInfo.dropoffStation || dep?.dropoffStation || ''}`
          : `Xuất phát ${vInfo.departureTime || dep?.departureTime || '08:00'} tại ${vInfo.stationName || dep?.stationName || dep?.pickupPoint || ''}`;
        if (nextStatus === BookingStatus.DEPOSITED || nextStatus === BookingStatus.PAID_FULL) {
          BookingModel.addNotification({
            userId: booking.userId || null,
            userEmail: booking.contactEmail || '',
            bookingId: booking.id,
            bookingCode: booking.bookingCode,
            type: nextStatus === BookingStatus.PAID_FULL ? 'BOOKING_PAID_FULL' : 'BOOKING_DEPOSITED',
            title: nextStatus === BookingStatus.PAID_FULL
              ? `Hoàn tất vé điện tử ${booking.bookingCode}`
              : `Đặt vé tour xe thành công · ${booking.bookingCode}`,
            message: `${tourName}${vLabel ? ` · ${vLabel}` : ''} · ${vInfo.vehicleName || dep?.vehicleName || 'Xe du lịch Mây'} (${vInfo.vehicleCode || dep?.vehicleCode || ''}) · ${seatLabel} · ${routeNote} · Dự kiến đến ${vInfo.estimatedArrivalTime || dep?.estimatedArrivalTime || ''}.`
          });
        }

        if (nextStatus === BookingStatus.REFUNDED) {
          EmailService.sendRefundOrCancellationNotice(booking, { refundAmount: payload.amount });
        } else {
          EmailService.sendBookingConfirmation(booking, paymentType);
        }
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

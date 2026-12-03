/**
 * Controller Quản Lý Đặt Chỗ & Giữ Chỗ (Booking Controller)
 */

const BookingModel = require('../models/booking.model');
const EmailService = require('../services/email.service');
const { calculateRefund } = require('../services/refund.service');
const { BookingStatus } = require('../services/booking.service');

const BookingController = {
  async createHold(req, res) {
    try {
      const { departure_id, adults_count, children_count, contact } = req.body;

      if (!departure_id || !adults_count || !contact?.full_name || !contact?.phone) {
        return res.status(400).json({
          status: 'error',
          code: 'VALIDATION_FAILED',
          message: 'Vui lòng cung cấp đầy đủ thông tin: Lịch khởi hành, số khách và liên hệ.'
        });
      }

      const booking = await BookingModel.createHoldBooking({
        departureId: departure_id,
        adultsCount: parseInt(adults_count, 10),
        childrenCount: parseInt(children_count, 10) || 0,
        userId: req.user?.id || null,
        contactName: contact.full_name,
        contactPhone: contact.phone,
        contactEmail: contact.email || '',
        notes: contact.notes || ''
      });

      return res.status(201).json({
        status: 'success',
        data: {
          booking_id: booking.id,
          booking_code: booking.bookingCode,
          status: booking.status,
          pricing: {
            total_amount: booking.totalAmount,
            deposit_required: booking.depositAmount,
            remaining_amount: booking.remainingAmount
          },
          hold_expires_at: booking.holdExpiresAt,
          checkout_url: `/checkout.html?code=${booking.bookingCode}`
        }
      });
    } catch (err) {
      if (err.message === 'INSUFFICIENT_SEATS') {
        return res.status(409).json({
          status: 'error',
          code: 'INSUFFICIENT_SEATS',
          message: 'Rất tiếc, số chỗ trống hiện tại không đủ đáp ứng yêu cầu của quý khách.',
          details: { available_seats: err.availableSeats }
        });
      }
      return res.status(500).json({ status: 'error', message: err.message });
    }
  },

  detail(req, res) {
    try {
      const booking = BookingModel.findById(req.params.id);
      if (!booking) {
        return res.status(404).json({ status: 'error', code: 'NOT_FOUND', message: 'Không tìm thấy đơn đặt tour.' });
      }
      return res.json({ status: 'success', data: booking });
    } catch (err) {
      return res.status(500).json({ status: 'error', message: err.message });
    }
  },

  list(req, res) {
    try {
      const filters = {
        status: req.query.status,
        departureId: req.query.departure_id
      };
      if (req.user?.role === 'CUSTOMER') {
        filters.userId = req.user.id;
        filters.userEmail = req.user.email;
      }
      const bookings = BookingModel.findAll(filters);
      return res.json({ status: 'success', data: bookings });
    } catch (err) {
      return res.status(500).json({ status: 'error', message: err.message });
    }
  },

  cancel(req, res) {
    try {
      const booking = BookingModel.findById(req.params.id);
      if (!booking) {
        return res.status(404).json({ status: 'error', message: 'Không tìm thấy đơn đặt tour.' });
      }

      const isOperator = req.user?.role === 'OPERATOR' || req.user?.role === 'ADMIN';
      const isOwner =
        booking.userId === req.user?.id ||
        (req.user?.email && booking.contactEmail?.toLowerCase() === req.user.email.toLowerCase());
      if (!isOperator && !isOwner) {
        return res.status(403).json({ status: 'error', code: 'FORBIDDEN', message: 'Bạn không có quyền huỷ đơn của khách khác.' });
      }

      const departureDate = new Date(booking.departure.departureDate);
      const isCancelledByOperator = req.body.reason === 'OPERATOR_CANCELLED' && isOperator;

      const refundResult = calculateRefund(
        departureDate,
        new Date(),
        booking.depositAmount,
        isCancelledByOperator,
        50000 // Phí giao dịch cổng (nếu có)
      );

      BookingModel.updateStatus(booking.id, BookingStatus.CANCELLED);
      EmailService.sendRefundOrCancellationNotice(booking, refundResult);

      return res.json({
        status: 'success',
        message: 'Hủy đơn đặt tour thành công',
        data: {
          booking_id: booking.id,
          booking_status: BookingStatus.CANCELLED,
          refund: refundResult
        }
      });
    } catch (err) {
      return res.status(500).json({ status: 'error', message: err.message });
    }
  }
};

module.exports = BookingController;

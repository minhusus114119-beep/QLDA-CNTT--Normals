/**
 * Controller Quản Lý Đặt Chỗ & Giữ Chỗ (Booking Controller)
 */

const BookingModel = require('../models/booking.model');
const EmailService = require('../services/email.service');
const { calculateRefund } = require('../services/refund.service');
const { BookingStatus } = require('../services/booking.service');

function isBookingOwner(booking, user) {
  if (!user) return false;
  return (
    booking.userId === user.id ||
    (user.email && booking.contactEmail?.toLowerCase() === user.email.toLowerCase())
  );
}

const BookingController = {
  seatMap(req, res) {
    try {
      const data = BookingModel.getDepartureSeatMap(req.params.id, req.query?.vehicle_type || null);
      if (!data) {
        return res.status(404).json({ status: 'error', code: 'NOT_FOUND', message: 'Không tìm thấy lịch khởi hành.' });
      }
      return res.json({ status: 'success', data });
    } catch (err) {
      return res.status(500).json({ status: 'error', message: err.message });
    }
  },

  async createHold(req, res) {
    try {
      const { departure_id, adults_count, children_count, selected_seats, vehicle_type, contact } = req.body;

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
        selectedSeats: Array.isArray(selected_seats) ? selected_seats : [],
        vehicleType: vehicle_type || null,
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
          seat_numbers: booking.seatNumbers || [],
          vehicle_type: booking.vehicleType,
          vehicle_type_label: booking.vehicleTypeLabel,
          vehicle_info: booking.vehicleInfo,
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
      if (err.message === 'SEAT_ALREADY_TAKEN') {
        return res.status(409).json({
          status: 'error',
          code: 'SEAT_ALREADY_TAKEN',
          message: `Ghế ${(err.conflictSeats || []).join(', ')} đã có khách khác đặt trước. Vui lòng chọn ghế khác.`,
          details: { conflict_seats: err.conflictSeats || [] }
        });
      }
      if (err.message === 'SEAT_COUNT_MISMATCH') {
        return res.status(400).json({
          status: 'error',
          code: 'SEAT_COUNT_MISMATCH',
          message: `Vui lòng chọn đúng ${err.expected} ghế tương ứng với số lượng khách.`
        });
      }
      if (err.message === 'INVALID_SEAT') {
        return res.status(400).json({
          status: 'error',
          code: 'INVALID_SEAT',
          message: `Mã ghế không hợp lệ cho loại xe đã chọn: ${(err.invalidSeats || []).join(', ')}.`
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
      if (req.user?.role === 'CUSTOMER' && !isBookingOwner(booking, req.user)) {
        return res.status(403).json({ status: 'error', code: 'FORBIDDEN', message: 'Bạn không có quyền xem đơn đặt tour của khách khác.' });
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
      const notifications = BookingModel.getNotifications(req.user);
      return res.json({ status: 'success', data: bookings, notifications });
    } catch (err) {
      return res.status(500).json({ status: 'error', message: err.message });
    }
  },

  notifications(req, res) {
    try {
      const notifications = BookingModel.getNotifications(req.user);
      const unreadCount = notifications.filter(n => !n.read).length;
      return res.json({ status: 'success', data: notifications, unread_count: unreadCount });
    } catch (err) {
      return res.status(500).json({ status: 'error', message: err.message });
    }
  },

  markNotificationsRead(req, res) {
    try {
      const updated = BookingModel.markNotificationsRead(req.user, req.body?.booking_code || null);
      return res.json({ status: 'success', data: { updated } });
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
      if (!isOperator && !isBookingOwner(booking, req.user)) {
        return res.status(403).json({ status: 'error', code: 'FORBIDDEN', message: 'Bạn không có quyền huỷ đơn của khách khác.' });
      }

      if ([BookingStatus.CANCELLED, BookingStatus.REFUNDED, BookingStatus.HOLD_EXPIRED].includes(booking.status)) {
        return res.status(400).json({
          status: 'error',
          code: 'VALIDATION_FAILED',
          message: 'Đơn đặt tour này đã kết thúc hoặc đã được huỷ trước đó.'
        });
      }

      const departureDate = new Date(booking.departure.departureDate);
      const isCancelledByOperator = req.body.reason === 'OPERATOR_CANCELLED' && isOperator;
      const paidAmount =
        booking.status === BookingStatus.PAID_FULL
          ? booking.totalAmount
          : booking.status === BookingStatus.DEPOSITED
            ? booking.depositAmount
            : 0;

      const refundResult =
        paidAmount === 0
          ? {
              refundAmount: 0,
              refundPercentage: 0,
              reason: 'Huỷ giữ chỗ tạm thời chưa thanh toán: Đã giải phóng chỗ trống.'
            }
          : calculateRefund(
              departureDate,
              new Date(),
              paidAmount,
              isCancelledByOperator,
              50000 // Phí giao dịch cổng (nếu có)
            );

      BookingModel.updateStatus(booking.id, BookingStatus.CANCELLED);
      const vLabel = booking.vehicleInfo?.vehicleTypeLabel || booking.vehicleTypeLabel || '';
      const vName = booking.vehicleInfo?.vehicleName || booking.departure?.vehicleName || '';
      const seatTxt = (booking.seatNumbers || []).length ? ` · Ghế ${booking.seatNumbers.join(', ')}` : '';
      BookingModel.addNotification({
        userId: booking.userId || null,
        userEmail: booking.contactEmail || '',
        bookingId: booking.id,
        bookingCode: booking.bookingCode,
        type: 'BOOKING_CANCELLED',
        title: `Đã huỷ đơn ${booking.bookingCode}`,
        message: `${booking.tour?.name || 'Tour du lịch Mây'}${vLabel ? ` · ${vLabel}` : ''}${vName ? ` (${vName})` : ''}${seatTxt} · Hoàn lại ${Number(refundResult.refundAmount || 0).toLocaleString('vi-VN')}đ (${refundResult.refundPercentage || 0}%).`
      });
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

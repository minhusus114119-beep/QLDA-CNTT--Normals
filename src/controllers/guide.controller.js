/**
 * Controller Quản Lý Hướng Dẫn Viên, Phân Công & Điểm Danh Hành Khách (Guide Controller)
 */

const db = require('../config/database');
const { checkGuideScheduleConflict } = require('../services/guide.service');
const SupabaseSync = require('../services/supabase-sync.service');

const GuideController = {
  list(req, res) {
    try {
      db.load();
      const guides = (db.data.guides || []).map(g => {
        const assignedCount = (db.data.guideAssignments || []).filter(a => a.guideId === g.id).length;
        return {
          ...g,
          assignedCount
        };
      });
      return res.json({ status: 'success', data: guides });
    } catch (err) {
      return res.status(500).json({ status: 'error', message: err.message });
    }
  },

  assign(req, res) {
    try {
      const { guide_id, departure_id } = req.body;
      db.load();

      const guide = db.data.guides.find(g => g.id === guide_id);
      const departure = db.data.departures.find(d => d.id === departure_id);

      if (!guide || !departure) {
        return res.status(404).json({ status: 'error', message: 'Không tìm thấy HDV hoặc Lịch khởi hành.' });
      }

      // Kiểm tra trùng lịch
      const guideAssignments = db.data.guideAssignments
        .filter(a => a.guideId === guide.id && a.departureId !== departure.id)
        .map(a => {
          const dep = db.data.departures.find(d => d.id === a.departureId);
          const tour = dep ? db.data.tours.find(t => t.id === dep.tourId) : null;
          return {
            guideId: a.guideId,
            departureId: a.departureId,
            tourName: tour?.name || 'Tour',
            departureDate: new Date(dep.departureDate),
            returnDate: new Date(dep.returnDate)
          };
        });

      const conflictCheck = checkGuideScheduleConflict(guideAssignments, {
        departureDate: new Date(departure.departureDate),
        returnDate: new Date(departure.returnDate)
      });

      if (conflictCheck.hasConflict) {
        return res.status(409).json({
          status: 'error',
          code: 'GUIDE_SCHEDULE_CONFLICT',
          message: `Hướng dẫn viên ${guide.fullName} bị trùng lịch với chuyến "${conflictCheck.conflictingTourName}".`
        });
      }

      // Thay thế phân công cũ nếu lịch đã có HDV khác
      db.data.guideAssignments = db.data.guideAssignments.filter(a => a.departureId !== departure.id);

      const newAssign = {
        id: `assign-${Date.now()}`,
        guideId: guide.id,
        departureId: departure.id,
        assignedAt: new Date().toISOString()
      };
      db.data.guideAssignments.push(newAssign);
      db.save();
      SupabaseSync.fireAndForget(() => SupabaseSync.upsertGuideAssignment(newAssign), 'Supabase Guide Assign');

      return res.status(201).json({
        status: 'success',
        message: `Đã phân công HDV ${guide.fullName} cho chuyến đi!`,
        data: newAssign
      });
    } catch (err) {
      return res.status(500).json({ status: 'error', message: err.message });
    }
  },

  schedule(req, res) {
    try {
      db.load();
      // Nếu là tài khoản GUIDE, chỉ xem được lịch phân công của chính mình (RBAC)
      let guideId = req.query.guide_id || 'guide-01';
      if (req.user?.role === 'GUIDE') {
        const linkedGuide = (db.data.guides || []).find(g => g.userId === req.user.id || g.id === req.user.guideId);
        guideId = linkedGuide ? linkedGuide.id : (req.user.guideId || 'guide-01');
      }
      const assignments = (db.data.guideAssignments || []).filter(a => a.guideId === guideId);

      const trips = assignments.map(a => {
        const departure = db.data.departures.find(d => d.id === a.departureId);
        const tour = departure ? db.data.tours.find(t => t.id === departure.tourId) : null;
        const confirmedBookings = db.data.bookings.filter(
          b => b.departureId === a.departureId && (b.status === 'DEPOSITED' || b.status === 'PAID_FULL')
        );

        const passengers = confirmedBookings.map(b => ({
          bookingId: b.id,
          bookingCode: b.bookingCode,
          name: b.contactName,
          phone: b.contactPhone,
          type: b.childrenCount > 0 ? `${b.adultsCount} Người lớn · ${b.childrenCount} Trẻ em` : `${b.adultsCount} Người lớn`,
          adults: b.adultsCount,
          children: b.childrenCount,
          notes: b.notes || '',
          checkedIn: Boolean(b.checkedIn)
        }));

        const totalGuests = passengers.reduce((sum, p) => sum + p.adults + p.children, 0);
        const checkedInGuests = passengers.filter(p => p.checkedIn).reduce((sum, p) => sum + p.adults + p.children, 0);
        const operatorNotes = passengers.filter(p => p.notes).map(p => `${p.name}: ${p.notes}`);

        return {
          assignment_id: a.id,
          departure_id: departure?.id,
          departure_code: departure?.code || 'PQ1812',
          tour_name: tour?.name,
          destination: tour?.destination,
          duration: `${tour?.durationDays}N${tour?.durationNights}Đ`,
          departure_date: departure?.departureDate,
          return_date: departure?.returnDate,
          pickup_point: departure?.pickupPoint || 'Sân bay / Điểm hẹn trung tâm · 08:30',
          leader_name: passengers[0]?.name || 'Đang cập nhật',
          passengers_count: totalGuests,
          checked_in_count: checkedInGuests,
          operator_notes: operatorNotes,
          passengers
        };
      });

      return res.json({ status: 'success', data: trips });
    } catch (err) {
      return res.status(500).json({ status: 'error', message: err.message });
    }
  },

  checkIn(req, res) {
    try {
      const { booking_id, checked_in } = req.body;
      db.load();
      const booking = db.data.bookings.find(b => b.id === booking_id || b.bookingCode === booking_id);
      if (!booking) {
        return res.status(404).json({ status: 'error', message: 'Không tìm thấy khách hàng trong chuyến.' });
      }
      booking.checkedIn = checked_in !== undefined ? Boolean(checked_in) : !booking.checkedIn;
      db.save();
      return res.json({ status: 'success', data: { id: booking.id, checkedIn: booking.checkedIn } });
    } catch (err) {
      return res.status(500).json({ status: 'error', message: err.message });
    }
  }
};

module.exports = GuideController;

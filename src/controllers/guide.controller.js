/**
 * Controller Quản Lý Hướng Dẫn Viên & Phân Công (Guide Controller)
 */

const db = require('../config/database');
const { checkGuideScheduleConflict } = require('../services/guide.service');

const GuideController = {
  list(req, res) {
    try {
      db.load();
      return res.json({ status: 'success', data: db.data.guides });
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
        .filter(a => a.guideId === guide.id)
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

      // Phân công thành công
      const newAssign = {
        id: `assign-${Date.now()}`,
        guideId: guide.id,
        departureId: departure.id,
        assignedAt: new Date().toISOString()
      };
      db.data.guideAssignments.push(newAssign);
      db.save();

      return res.status(201).json({
        status: 'success',
        message: 'Phân công hướng dẫn viên thành công!',
        data: newAssign
      });
    } catch (err) {
      return res.status(500).json({ status: 'error', message: err.message });
    }
  },

  schedule(req, res) {
    try {
      db.load();
      const guideId = req.user?.id || req.query.guide_id || 'guide-01';
      const assignments = db.data.guideAssignments.filter(a => a.guideId === guideId);

      const trips = assignments.map(a => {
        const departure = db.data.departures.find(d => d.id === a.departureId);
        const tour = departure ? db.data.tours.find(t => t.id === departure.tourId) : null;
        const passengers = db.data.bookings
          .filter(b => b.departureId === a.departureId && (b.status === 'DEPOSITED' || b.status === 'PAID_FULL'))
          .map(b => ({
            name: b.contactName,
            phone: b.contactPhone,
            adults: b.adultsCount,
            children: b.childrenCount,
            notes: b.notes
          }));

        return {
          assignment_id: a.id,
          tour_name: tour?.name,
          departure_date: departure?.departureDate,
          return_date: departure?.returnDate,
          passengers_count: passengers.reduce((sum, p) => sum + p.adults + p.children, 0),
          passengers
        };
      });

      return res.json({ status: 'success', data: trips });
    } catch (err) {
      return res.status(500).json({ status: 'error', message: err.message });
    }
  }
};

module.exports = GuideController;

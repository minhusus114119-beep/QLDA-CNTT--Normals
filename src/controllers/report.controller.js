/**
 * Controller Báo Cáo & Thống Kê Điều Hành (Report Controller - AC-08)
 */

const db = require('../config/database');

const ReportController = {
  dashboard(req, res) {
    try {
      db.load();

      // 1. Doanh thu thực nhận
      const totalRevenue = db.data.payments
        .filter(p => p.status === 'SUCCESS')
        .reduce((sum, p) => sum + p.amount, 0);

      // 2. Tổng số bookings
      const totalBookings = db.data.bookings.length;
      const depositedBookings = db.data.bookings.filter(b => b.status === 'DEPOSITED' || b.status === 'PAID_FULL').length;

      // 3. Tỷ lệ lấp đầy
      let totalMaxSeats = 0;
      let totalOccupiedSeats = 0;
      db.data.departures.forEach(d => {
        totalMaxSeats += d.maxSeats;
        const bks = db.data.bookings.filter(b => b.departureId === d.id && (b.status === 'DEPOSITED' || b.status === 'PAID_FULL'));
        totalOccupiedSeats += bks.reduce((sum, b) => sum + b.adultsCount + b.childrenCount, 0);
      });
      const occupancyRate = totalMaxSeats > 0 ? Math.round((totalOccupiedSeats / totalMaxSeats) * 100) : 0;

      // 4. Cảnh báo tour có nguy cơ hủy do không đủ khách tối thiểu (AC-08)
      const now = new Date();
      const warningDepartures = [];

      db.data.departures.forEach(d => {
        const deadline = new Date(d.bookingDeadline);
        const diffDays = Math.ceil((deadline.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
        const bks = db.data.bookings.filter(b => b.departureId === d.id && (b.status === 'DEPOSITED' || b.status === 'PAID_FULL'));
        const bookedGuests = bks.reduce((sum, b) => sum + b.adultsCount + b.childrenCount, 0);

        // Nếu sắp đến hạn chốt (dưới 10 ngày) mà số khách < số khách tối thiểu
        if (diffDays <= 10 && bookedGuests < d.minSeats && d.status === 'OPEN') {
          const tour = db.data.tours.find(t => t.id === d.tourId);
          warningDepartures.push({
            departure_id: d.id,
            tour_name: tour?.name,
            departure_date: d.departureDate,
            booked_guests: bookedGuests,
            min_seats: d.minSeats,
            days_left_to_deadline: diffDays,
            warning: `Chỉ còn ${diffDays} ngày tới hạn chốt nhưng mới có ${bookedGuests}/${d.minSeats} khách tối thiểu.`
          });
        }
      });

      return res.json({
        status: 'success',
        data: {
          metrics: {
            total_revenue: totalRevenue,
            total_bookings: totalBookings,
            confirmed_bookings: depositedBookings,
            occupancy_rate: `${occupancyRate}%`
          },
          low_booking_alerts: warningDepartures
        }
      });
    } catch (err) {
      return res.status(500).json({ status: 'error', message: err.message });
    }
  }
};

module.exports = ReportController;

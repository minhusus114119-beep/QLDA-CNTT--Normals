/**
 * Controller Báo Cáo & Thống Kê Điều Hành (Report Controller - AC-08)
 */

const db = require('../config/database');
const { calculateAvailableSeats } = require('../services/booking.service');

const ReportController = {
  dashboard(req, res) {
    try {
      db.load();
      const now = new Date();

      // 1. Doanh thu thực nhận
      const totalRevenue = (db.data.payments || [])
        .filter(p => p.status === 'SUCCESS')
        .reduce((sum, p) => sum + p.amount, 0);

      // 2. Thống kê đơn hàng
      const bookings = db.data.bookings || [];
      const totalBookings = bookings.length;
      const confirmedBookings = bookings.filter(b => b.status === 'DEPOSITED' || b.status === 'PAID_FULL').length;
      const pendingHolds = bookings.filter(b => b.status === 'PENDING_HOLD').length;
      const cancelledBookings = bookings.filter(b => b.status === 'CANCELLED').length;
      const cancellationRate = totalBookings > 0 ? ((cancelledBookings / totalBookings) * 100).toFixed(1) : '0.0';
      const avgOrderValue = confirmedBookings > 0
        ? Math.round(
            bookings
              .filter(b => b.status === 'DEPOSITED' || b.status === 'PAID_FULL')
              .reduce((s, b) => s + b.totalAmount, 0) / confirmedBookings
          )
        : 0;

      // 3. Tỷ lệ lấp đầy & Doanh thu theo điểm đến
      let totalMaxSeats = 0;
      let totalOccupiedSeats = 0;
      const byDestMap = {};
      const upcomingDepartures = [];
      const warningDepartures = [];
      let unassignedCount = 0;

      (db.data.departures || []).forEach(d => {
        const tour = (db.data.tours || []).find(t => t.id === d.tourId);
        const dest = tour?.destination || 'Khác';
        const depBookings = bookings.filter(b => b.departureId === d.id);
        const availableSeats = calculateAvailableSeats(d.maxSeats, depBookings, now);
        const occupiedSeats = d.maxSeats - availableSeats;

        totalMaxSeats += d.maxSeats;
        totalOccupiedSeats += occupiedSeats;

        const assignment = (db.data.guideAssignments || []).find(a => a.departureId === d.id);
        const guide = assignment ? (db.data.guides || []).find(g => g.id === assignment.guideId) : null;
        if (!guide) unassignedCount++;

        const confirmedList = depBookings.filter(b => b.status === 'DEPOSITED' || b.status === 'PAID_FULL');
        const confirmedGuests = confirmedList.reduce((sum, b) => sum + b.adultsCount + b.childrenCount, 0);
        const depRevenue = confirmedList.reduce((sum, b) => sum + b.depositAmount, 0);

        if (!byDestMap[dest]) {
          byDestMap[dest] = { destination: dest, orders: 0, guests: 0, revenue: 0, maxSeats: 0, occupied: 0 };
        }
        byDestMap[dest].orders += confirmedList.length;
        byDestMap[dest].guests += confirmedGuests;
        byDestMap[dest].revenue += depRevenue;
        byDestMap[dest].maxSeats += d.maxSeats;
        byDestMap[dest].occupied += occupiedSeats;

        upcomingDepartures.push({
          id: d.id,
          code: d.code || d.id.toUpperCase(),
          tourId: d.tourId,
          tourName: tour?.name || 'Tour',
          destination: dest,
          departureDate: d.departureDate,
          returnDate: d.returnDate,
          bookedSeats: occupiedSeats,
          maxSeats: d.maxSeats,
          availableSeats,
          minSeats: d.minSeats,
          guideId: guide?.id || null,
          guideName: guide?.fullName || null,
          status: availableSeats === 0 ? 'Đã đủ chỗ' : !guide ? 'Cần HDV' : `Còn ${availableSeats} chỗ`
        });

        const deadline = new Date(d.bookingDeadline);
        const diffDays = Math.ceil((deadline.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
        if (diffDays <= 10 && confirmedGuests < d.minSeats && d.status === 'OPEN') {
          warningDepartures.push({
            departure_id: d.id,
            tour_name: tour?.name,
            departure_date: d.departureDate,
            booked_guests: confirmedGuests,
            min_seats: d.minSeats,
            days_left_to_deadline: diffDays,
            warning: `Chỉ còn ${diffDays} ngày tới hạn chốt nhưng mới có ${confirmedGuests}/${d.minSeats} khách tối thiểu.`
          });
        }
      });

      const occupancyRate = totalMaxSeats > 0 ? Math.round((totalOccupiedSeats / totalMaxSeats) * 100) : 0;
      const revenueByDestination = Object.values(byDestMap).map(item => ({
        destination: item.destination,
        orders: item.orders,
        guests: item.guests,
        revenue: item.revenue,
        occupancyRate: item.maxSeats > 0 ? Math.round((item.occupied / item.maxSeats) * 100) : 0
      }));

      const newCustomToursCount = (db.data.customTourRequests || []).filter(r => r.status === 'Mới nhận').length;

      return res.json({
        status: 'success',
        data: {
          metrics: {
            total_revenue: totalRevenue,
            total_bookings: totalBookings,
            confirmed_bookings: confirmedBookings,
            pending_holds: pendingHolds,
            cancelled_bookings: cancelledBookings,
            cancellation_rate: `${cancellationRate}%`,
            avg_order_value: avgOrderValue,
            occupancy_rate: `${occupancyRate}%`,
            total_guests_upcoming: totalOccupiedSeats
          },
          attention: {
            pending_holds_count: pendingHolds,
            unassigned_departures_count: unassignedCount,
            new_custom_tours_count: newCustomToursCount
          },
          upcoming_departures: upcomingDepartures.sort((a, b) => new Date(a.departureDate) - new Date(b.departureDate)),
          revenue_by_destination: revenueByDestination,
          low_booking_alerts: warningDepartures
        }
      });
    } catch (err) {
      return res.status(500).json({ status: 'error', message: err.message });
    }
  }
};

module.exports = ReportController;

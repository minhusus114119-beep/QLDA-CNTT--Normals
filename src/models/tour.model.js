/**
 * Model Quản lý Tour & Lịch Khởi Hành (Tour & Departure Model)
 */

const db = require('../config/database');
const { calculateAvailableSeats } = require('../services/booking.service');

const TourModel = {
  findAll(filters = {}) {
    db.load();
    let tours = [...db.data.tours];

    // Lọc theo điểm đến
    if (filters.destination) {
      const destLower = filters.destination.toLowerCase();
      tours = tours.filter(t => t.destination.toLowerCase().includes(destLower) || t.name.toLowerCase().includes(destLower));
    }

    // Lọc theo số ngày
    if (filters.durationDays) {
      tours = tours.filter(t => t.durationDays === parseInt(filters.durationDays, 10));
    }

    // Lọc theo ngân sách tối đa
    if (filters.budgetMax) {
      const max = parseInt(filters.budgetMax, 10);
      tours = tours.filter(t => t.basePrice <= max);
    }

    // Gắn thêm thông tin lịch khởi hành gần nhất & số chỗ còn
    const now = new Date();
    return tours.map(t => {
      const departures = db.data.departures.filter(d => d.tourId === t.id && new Date(d.departureDate) > now);
      const departuresWithSeats = departures.map(d => {
        const bookings = db.data.bookings.filter(b => b.departureId === d.id);
        const availableSeats = calculateAvailableSeats(d.maxSeats, bookings, now);
        return {
          ...d,
          availableSeats
        };
      });

      // Lọc tour còn chỗ nếu có yêu cầu
      const totalAvailable = departuresWithSeats.reduce((sum, d) => sum + d.availableSeats, 0);

      return {
        ...t,
        departures: departuresWithSeats,
        totalAvailableSeats: totalAvailable,
        nextDepartureDate: departures[0]?.departureDate || null
      };
    });
  },

  findById(id) {
    db.load();
    const tour = db.data.tours.find(t => t.id === id || t.slug === id);
    if (!tour) return null;

    const now = new Date();
    const departures = db.data.departures
      .filter(d => d.tourId === tour.id)
      .map(d => {
        const bookings = db.data.bookings.filter(b => b.departureId === d.id);
        const availableSeats = calculateAvailableSeats(d.maxSeats, bookings, now);
        return {
          ...d,
          availableSeats
        };
      });

    return {
      ...tour,
      departures
    };
  },

  findDepartureById(departureId) {
    db.load();
    const departure = db.data.departures.find(d => d.id === departureId);
    if (!departure) return null;

    const tour = db.data.tours.find(t => t.id === departure.tourId);
    const bookings = db.data.bookings.filter(b => b.departureId === departure.id);
    const availableSeats = calculateAvailableSeats(departure.maxSeats, bookings, new Date());

    return {
      ...departure,
      tour,
      availableSeats
    };
  },

  create(tourData) {
    db.load();
    const newTour = {
      id: `tour-${Date.now()}`,
      slug: tourData.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      ...tourData,
      createdAt: new Date().toISOString()
    };
    db.data.tours.push(newTour);
    db.save();
    return newTour;
  },

  createDeparture(depData) {
    db.load();
    const newDep = {
      id: `dep-${Date.now()}`,
      status: 'OPEN',
      ...depData,
      createdAt: new Date().toISOString()
    };
    db.data.departures.push(newDep);
    db.save();
    return newDep;
  }
};

module.exports = TourModel;

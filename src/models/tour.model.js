/**
 * Model Quản lý Tour & Lịch Khởi Hành (Tour & Departure Model)
 */

const db = require('../config/database');
const { calculateAvailableSeats } = require('../services/booking.service');
const SupabaseSync = require('../services/supabase-sync.service');

const TourModel = {
  findAll(filters = {}) {
    db.load();
    const now = new Date();

    let tours = db.data.tours.map(t => {
      const departures = db.data.departures
        .filter(d => d.tourId === t.id && new Date(d.departureDate) > now)
        .map(d => {
          const bookings = db.data.bookings.filter(b => b.departureId === d.id);
          const availableSeats = calculateAvailableSeats(d.maxSeats, bookings, now);
          const assignment = (db.data.guideAssignments || []).find(a => a.departureId === d.id);
          const guide = assignment ? (db.data.guides || []).find(g => g.id === assignment.guideId) : null;
          return {
            ...d,
            availableSeats,
            bookedSeats: d.maxSeats - availableSeats,
            guideName: guide ? guide.fullName : null,
            guideId: guide ? guide.id : null
          };
        })
        .sort((a, b) => new Date(a.departureDate) - new Date(b.departureDate));

      const totalAvailable = departures.reduce((sum, d) => sum + d.availableSeats, 0);

      return {
        ...t,
        departures,
        totalAvailableSeats: totalAvailable,
        nextDepartureDate: departures[0]?.departureDate || null
      };
    });

    // Lọc theo điểm đến hoặc tên tour
    if (filters.destination && filters.destination !== 'Tất cả') {
      const destLower = filters.destination.toLowerCase();
      tours = tours.filter(
        t =>
          t.destination.toLowerCase().includes(destLower) ||
          t.name.toLowerCase().includes(destLower)
      );
    }

    // Lọc theo danh mục (Biển đảo, Núi rừng, Văn hóa)
    if (filters.category && filters.category !== 'Tất cả') {
      tours = tours.filter(t => t.category === filters.category);
    }

    // Lọc theo số ngày cụ thể hoặc khoảng thời lượng (1-2, 3-4, 5+)
    if (filters.durationDays) {
      tours = tours.filter(t => t.durationDays === parseInt(filters.durationDays, 10));
    }
    if (filters.durationRange) {
      if (filters.durationRange === '1-2') {
        tours = tours.filter(t => t.durationDays >= 1 && t.durationDays <= 2);
      } else if (filters.durationRange === '3-4') {
        tours = tours.filter(t => t.durationDays >= 3 && t.durationDays <= 4);
      } else if (filters.durationRange === '5+') {
        tours = tours.filter(t => t.durationDays >= 5);
      }
    }

    // Lọc theo khoảng ngân sách
    if (filters.budgetMin) {
      const min = parseInt(filters.budgetMin, 10);
      tours = tours.filter(t => t.basePrice >= min);
    }
    if (filters.budgetMax) {
      const max = parseInt(filters.budgetMax, 10);
      tours = tours.filter(t => t.basePrice <= max);
    }

    // Lọc chỉ tour còn chỗ
    if (filters.onlyAvailable === 'true' || filters.onlyAvailable === true) {
      tours = tours.filter(t => t.totalAvailableSeats > 0);
    }

    // Lọc theo trạng thái mở bán (cho trang khách)
    if (filters.status) {
      tours = tours.filter(t => (t.status || 'Đang mở bán') === filters.status);
    }

    // Sắp xếp
    if (filters.sort === 'price_asc') {
      tours.sort((a, b) => a.basePrice - b.basePrice);
    } else if (filters.sort === 'price_desc') {
      tours.sort((a, b) => b.basePrice - a.basePrice);
    } else if (filters.sort === 'popular') {
      tours.sort((a, b) => (b.reviewsCount || 0) - (a.reviewsCount || 0));
    }

    return tours;
  },

  findById(id) {
    db.load();
    const tour = db.data.tours.find(t => t.id === id || t.slug === id || t.code === id);
    if (!tour) return null;

    const now = new Date();
    const departures = db.data.departures
      .filter(d => d.tourId === tour.id)
      .map(d => {
        const bookings = db.data.bookings.filter(b => b.departureId === d.id);
        const availableSeats = calculateAvailableSeats(d.maxSeats, bookings, now);
        return {
          ...d,
          availableSeats,
          bookedSeats: d.maxSeats - availableSeats
        };
      })
      .sort((a, b) => new Date(a.departureDate) - new Date(b.departureDate));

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
    const code = tourData.code || `TR${String(db.data.tours.length + 1).padStart(2, '0')}`;
    const newTour = {
      id: `tour-${Date.now()}`,
      code,
      slug: tourData.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      category: tourData.category || 'Biển đảo',
      departureCity: tourData.departureCity || 'TP.HCM',
      rating: 5.0,
      reviewsCount: 0,
      bookedCustomersCount: 0,
      status: tourData.status || 'Đang mở bán',
      ...tourData,
      createdAt: new Date().toISOString()
    };
    db.data.tours.push(newTour);
    db.save();
    SupabaseSync.fireAndForget(() => SupabaseSync.upsertTour(newTour), 'Supabase Tour Create');
    return newTour;
  },

  update(id, fields = {}) {
    db.load();
    const tour = db.data.tours.find(t => t.id === id || t.slug === id || t.code === id);
    if (!tour) return null;

    const allowed = ['name', 'destination', 'category', 'departureCity', 'durationDays', 'durationNights', 'basePrice', 'description', 'featuredImage', 'included', 'excluded', 'itinerary', 'routeMap', 'status', 'isActive'];
    for (const key of allowed) {
      if (fields[key] !== undefined) {
        if (key === 'durationDays' || key === 'durationNights' || key === 'basePrice') {
          tour[key] = parseInt(fields[key], 10);
        } else {
          tour[key] = fields[key];
        }
      }
    }
    tour.updatedAt = new Date().toISOString();
    db.save();
    SupabaseSync.fireAndForget(() => SupabaseSync.upsertTour(tour), 'Supabase Tour Update');
    return tour;
  },

  deleteOrArchive(id) {
    db.load();
    const idx = db.data.tours.findIndex(t => t.id === id || t.slug === id || t.code === id);
    if (idx === -1) return { found: false };
    const tour = db.data.tours[idx];

    const linkedDeps = (db.data.departures || []).filter(d => d.tourId === tour.id);
    const hasOpenDeparture = linkedDeps.some(d => ['OPEN', 'CONFIRMED', 'FULL'].includes(d.status));
    const depIds = new Set(linkedDeps.map(d => d.id));
    const hasActiveBooking = (db.data.bookings || []).some(
      b => depIds.has(b.departureId) && !['CANCELLED', 'HOLD_EXPIRED', 'REFUNDED'].includes(b.status)
    );

    if (hasOpenDeparture || hasActiveBooking) {
      return {
        found: true,
        blocked: true,
        reason: 'TOUR_HAS_ACTIVE_DEPARTURES_OR_BOOKINGS',
        tour
      };
    }

    tour.status = 'Lưu trữ';
    tour.isActive = false;
    tour.updatedAt = new Date().toISOString();
    db.save();
    SupabaseSync.fireAndForget(() => SupabaseSync.upsertTour(tour), 'Supabase Tour Archive');
    return { found: true, blocked: false, archived: true, tour };
  },

  createDeparture(depData) {
    db.load();
    const newDep = {
      id: `dep-${Date.now()}`,
      code: depData.code || `DEP${String(db.data.departures.length + 10)}`,
      status: 'OPEN',
      ...depData,
      createdAt: new Date().toISOString()
    };
    db.data.departures.push(newDep);
    db.save();
    SupabaseSync.fireAndForget(() => SupabaseSync.upsertDeparture(newDep), 'Supabase Departure Create');
    return newDep;
  },

  updateDeparture(id, fields = {}) {
    db.load();
    const dep = (db.data.departures || []).find(d => d.id === id || d.code === id);
    if (!dep) return null;

    const allowed = ['departureDate', 'returnDate', 'departureTime', 'estimatedArrivalTime', 'vehicleName', 'vehicleCode', 'stationName', 'dropoffStation', 'adultPrice', 'childPrice', 'maxSeats', 'minSeats', 'bookingDeadline', 'pickupPoint', 'status'];
    for (const key of allowed) {
      if (fields[key] !== undefined) {
        if (['adultPrice', 'childPrice', 'maxSeats', 'minSeats'].includes(key)) {
          dep[key] = parseInt(fields[key], 10);
        } else {
          dep[key] = fields[key];
        }
      }
    }
    dep.updatedAt = new Date().toISOString();
    db.save();
    SupabaseSync.fireAndForget(() => SupabaseSync.upsertDeparture(dep), 'Supabase Departure Update');
    return dep;
  }
};

module.exports = TourModel;

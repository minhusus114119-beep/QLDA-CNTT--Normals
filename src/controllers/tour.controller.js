/**
 * Controller Quản Lý Tour & Lịch Khởi Hành
 */

const TourModel = require('../models/tour.model');

const TourController = {
  list(req, res) {
    try {
      const filters = {
        destination: req.query.destination,
        category: req.query.category,
        durationDays: req.query.duration,
        durationRange: req.query.duration_range,
        budgetMin: req.query.budget_min,
        budgetMax: req.query.budget_max,
        onlyAvailable: req.query.only_available,
        status: req.query.status,
        sort: req.query.sort
      };
      const tours = TourModel.findAll(filters);
      return res.json({
        status: 'success',
        data: {
          items: tours,
          total: tours.length
        }
      });
    } catch (err) {
      return res.status(500).json({ status: 'error', message: err.message });
    }
  },

  detail(req, res) {
    try {
      const tour = TourModel.findById(req.params.id);
      if (!tour) {
        return res.status(404).json({ status: 'error', code: 'NOT_FOUND', message: 'Không tìm thấy tour du lịch.' });
      }
      return res.json({ status: 'success', data: tour });
    } catch (err) {
      return res.status(500).json({ status: 'error', message: err.message });
    }
  },

  create(req, res) {
    try {
      const { name, destination, category, durationDays, durationNights, basePrice, description, featuredImage, included, excluded, itinerary, status } = req.body;
      if (!name || !destination || !basePrice) {
        return res.status(400).json({ status: 'error', message: 'Thiếu thông tin bắt buộc của tour.' });
      }
      const newTour = TourModel.create({
        name,
        destination,
        category: category || 'Khám phá',
        durationDays: parseInt(durationDays, 10) || 3,
        durationNights: parseInt(durationNights, 10) || 2,
        basePrice: parseInt(basePrice, 10),
        description: description || '',
        featuredImage: featuredImage || 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800',
        included: included || ['Xe đưa đón', 'Khách sạn', 'Ăn theo lịch trình'],
        excluded: excluded || ['Vé máy bay', 'Chi phí cá nhân'],
        itinerary: itinerary || [{ day: 1, title: 'Khởi hành & tham quan', subtitle: 'Đón đoàn · Check-in khách sạn' }],
        status: status || 'Đang mở bán'
      });
      return res.status(201).json({ status: 'success', data: newTour });
    } catch (err) {
      return res.status(500).json({ status: 'error', message: err.message });
    }
  },

  createDeparture(req, res) {
    try {
      const { tourId, departureDate, returnDate, adultPrice, childPrice, maxSeats, minSeats, bookingDeadline } = req.body;
      if (!tourId || !departureDate || !adultPrice || !maxSeats) {
        return res.status(400).json({ status: 'error', message: 'Thiếu thông tin bắt buộc của lịch khởi hành.' });
      }
      const newDep = TourModel.createDeparture({
        tourId,
        departureDate,
        returnDate: returnDate || departureDate,
        adultPrice: parseInt(adultPrice, 10),
        childPrice: parseInt(childPrice, 10) || Math.round(adultPrice * 0.7),
        maxSeats: parseInt(maxSeats, 10),
        minSeats: parseInt(minSeats, 10) || 6,
        bookingDeadline: bookingDeadline || departureDate
      });
      return res.status(201).json({ status: 'success', data: newDep });
    } catch (err) {
      return res.status(500).json({ status: 'error', message: err.message });
    }
  }
};

module.exports = TourController;

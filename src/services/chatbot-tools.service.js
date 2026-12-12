/**
 * Bộ 7 Công Cụ Nội Bộ (Server-Side AI Tool Calling) cho Trợ lý Mây AI
 * Bám sát 100% Hợp đồng Công cụ tại Mục 6.2 của `spec.md`:
 *   1. search_tours
 *   2. get_tour_detail
 *   3. check_availability
 *   4. get_refund_policy
 *   5. create_hold
 *   6. get_my_bookings (kèm PII Masking bảo vệ dữ liệu cá nhân khách hàng)
 *   7. request_custom_tour
 */

const db = require('../config/database');
const TourModel = require('../models/tour.model');
const BookingModel = require('../models/booking.model');
const CustomTourModel = require('../models/custom-tour.model');
const { calculateRefund } = require('./refund.service');
const { maskPII } = require('./audit-log.service');
const TripOptimizerService = require('./trip-optimizer.service');

function stripTones(s = '') {
  return String(s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

const TOOL_DECLARATIONS = [
  {
    name: 'find_best_vehicle_trips',
    description: 'Tự động tìm và xếp hạng Top những chuyến xe tốt nhất (chấm điểm thang 100 theo tình trạng ít kẹt xe, giá tốt nhất trong ngân sách, loại xe Limousine/Xe du lịch chạy thẳng hoặc Xe khách giường nằm, và tự động chọn cụm ghế đẹp còn trống). Hãy ưu tiên gọi tool này khi khách nhờ tìm chuyến xe tốt nhất, ít kẹt xe, xe êm hoặc gợi ý chuyến tối ưu.',
    parameters: {
      type: 'object',
      properties: {
        destination: { type: 'string', description: 'Điểm đến mong muốn (VD: Nha Trang, Đà Lạt, Phú Quốc, Hạ Long, Ninh Bình, Đà Nẵng, Quy Nhơn). Bỏ trống nếu tìm trên mọi tuyến.' },
        budget_max: { type: 'integer', description: 'Ngân sách tối đa mỗi người lớn (VND)' },
        guests: { type: 'integer', description: 'Tổng số hành khách dự kiến (mặc định 2)' },
        vehicle_type: { type: 'string', description: 'TOUR_BUS (Xe du lịch ghế ngồi 1 tầng chạy thẳng không ghé trạm) hoặc COACH_SLEEPER (Xe khách giường nằm 2 tầng có ghé trạm đặc sản)' },
        preference: { type: 'string', description: 'Yêu cầu ưu tiên của khách (VD: chạy thẳng nhanh, giường nằm êm, ít kẹt xe)' }
      }
    }
  },
  {
    name: 'search_tours',
    description: 'Tìm kiếm danh sách tour du lịch trong nước và lịch khởi hành còn chỗ theo điểm đến, ngày đi, ngân sách tối đa, thời lượng và số khách.',
    parameters: {
      type: 'object',
      properties: {
        destination: { type: 'string', description: 'Điểm đến (VD: Đà Lạt, Phú Quốc, Nha Trang, Hạ Long, Ninh Bình, Đà Nẵng, Quy Nhơn)' },
        date_from: { type: 'string', description: 'Ngày đi sớm nhất YYYY-MM-DD' },
        date_to: { type: 'string', description: 'Ngày đi muộn nhất YYYY-MM-DD' },
        budget_max: { type: 'integer', description: 'Ngân sách tối đa mỗi người lớn (VND)' },
        duration_days: { type: 'integer', description: 'Số ngày đi mong muốn' },
        guests: { type: 'integer', description: 'Tổng số khách dự kiến' }
      }
    }
  },
  {
    name: 'get_tour_detail',
    description: 'Lấy lịch trình chi tiết từng ngày, dịch vụ bao gồm/không bao gồm và trạm dừng chân của một tour cụ thể.',
    parameters: {
      type: 'object',
      properties: {
        tour_id: { type: 'string', description: 'ID, slug, mã tour hoặc tên điểm đến của tour' }
      },
      required: ['tour_id']
    }
  },
  {
    name: 'check_availability',
    description: 'Kiểm tra tình trạng chỗ trống theo thời gian thực của một lịch khởi hành hoặc điểm đến.',
    parameters: {
      type: 'object',
      properties: {
        departure_id: { type: 'string', description: 'ID hoặc mã lịch khởi hành (hoặc tên điểm đến)' },
        guests: { type: 'integer', description: 'Số lượng chỗ khách muốn kiểm tra' }
      },
      required: ['departure_id', 'guests']
    }
  },
  {
    name: 'get_refund_policy',
    description: 'Lấy bảng chính sách hoàn hủy tour chính thức theo mốc ngày trước khởi hành (BR-03).',
    parameters: {
      type: 'object',
      properties: {
        days_before_departure: { type: 'integer', description: 'Số ngày hủy trước ngày khởi hành (tùy chọn)' }
      }
    }
  },
  {
    name: 'create_hold',
    description: 'Tạo đơn giữ chỗ tạm thời 15 phút sau khi khách đã xác nhận đồng ý và cung cấp thông tin liên hệ.',
    parameters: {
      type: 'object',
      properties: {
        departure_id: { type: 'string', description: 'ID lịch khởi hành' },
        adults: { type: 'integer', description: 'Số người lớn (>=1)' },
        children: { type: 'integer', description: 'Số trẻ em (>=0)' },
        contact_name: { type: 'string', description: 'Họ tên người liên hệ' },
        contact_phone: { type: 'string', description: 'Số điện thoại liên hệ' },
        contact_email: { type: 'string', description: 'Email nhận vé' }
      },
      required: ['departure_id', 'adults', 'contact_name', 'contact_phone']
    }
  },
  {
    name: 'get_my_bookings',
    description: 'Tra cứu trạng thái đơn đặt tour của khách hàng đang đăng nhập hoặc theo mã đơn đặt chỗ.',
    parameters: {
      type: 'object',
      properties: {
        booking_code: { type: 'string', description: 'Mã đơn đặt tour cần tra cứu (VD: MY261201)' }
      }
    }
  },
  {
    name: 'request_custom_tour',
    description: 'Gửi yêu cầu thiết kế tour riêng cho đoàn đông, team building hoặc lịch trình cá nhân hóa.',
    parameters: {
      type: 'object',
      properties: {
        destination: { type: 'string' },
        estimated_date: { type: 'string' },
        guests: { type: 'string' },
        budget: { type: 'string' },
        notes: { type: 'string' },
        contact_name: { type: 'string' },
        contact_phone: { type: 'string' },
        contact_email: { type: 'string' }
      },
      required: ['destination', 'contact_phone']
    }
  }
];

const ChatbotToolsService = {
  TOOL_DECLARATIONS,

  find_best_vehicle_trips(params = {}) {
    return TripOptimizerService.findBestVehicleTrips({
      destination: params.destination || null,
      budgetMax: params.budget_max || null,
      guests: params.guests || 2,
      vehicleType: params.vehicle_type || null,
      preference: params.preference || '',
      dateFrom: params.date_from || null,
      dateTo: params.date_to || null,
      limit: params.limit || 3
    });
  },

  search_tours(params = {}) {
    const filters = {
      destination: params.destination || undefined,
      budgetMax: params.budget_max || undefined,
      durationDays: params.duration_days || undefined,
      onlyAvailable: true,
      sort: 'price_asc'
    };
    let tours = TourModel.findAll(filters);

    if (params.date_from || params.date_to) {
      const fromTs = params.date_from ? new Date(params.date_from).getTime() : 0;
      const toTs = params.date_to ? new Date(params.date_to).getTime() + 86399999 : Number.MAX_SAFE_INTEGER;
      tours = tours
        .map(t => {
          const filteredDeps = (t.departures || []).filter(d => {
            const ts = new Date(d.departureDate).getTime();
            return ts >= fromTs && ts <= toTs;
          });
          return {
            ...t,
            departures: filteredDeps,
            totalAvailableSeats: filteredDeps.reduce((s, d) => s + d.availableSeats, 0)
          };
        })
        .filter(t => t.departures.length > 0);
    }

    const guests = Number(params.guests) || 0;
    if (guests > 0) {
      tours = tours.filter(t => t.totalAvailableSeats >= guests);
    }

    return {
      matches_count: tours.length,
      raw_tours: tours.slice(0, 3),
      tours: tours.slice(0, 3).map(t => ({
        tour_id: t.id,
        code: t.code,
        title: t.name,
        destination: t.destination,
        duration: `${t.durationDays} ngày ${t.durationNights} đêm`,
        base_price: t.basePrice,
        total_available_seats: t.totalAvailableSeats,
        departures: (t.departures || []).map(d => ({
          departure_id: d.id,
          code: d.code,
          departure_date: d.departureDate,
          adult_price: d.adultPrice,
          child_price: d.childPrice,
          available_seats: d.availableSeats
        }))
      }))
    };
  },

  get_tour_detail({ tour_id } = {}) {
    if (!tour_id) return { found: false, message: 'Thiếu mã tour cần tra cứu.' };
    let tour = TourModel.findById(tour_id);
    if (!tour) {
      const norm = stripTones(tour_id);
      const all = TourModel.findAll({});
      tour = all.find(
        t =>
          stripTones(t.name).includes(norm) ||
          stripTones(t.destination).includes(norm) ||
          stripTones(t.code || '') === norm
      ) || null;
    }
    if (!tour) return { found: false, message: `Không tìm thấy tour "${tour_id}" trong hệ thống.` };

    return {
      found: true,
      tour_id: tour.id,
      code: tour.code,
      title: tour.name,
      destination: tour.destination,
      duration: `${tour.durationDays} ngày ${tour.durationNights} đêm`,
      base_price: tour.basePrice,
      description: tour.description,
      itinerary: tour.itinerary || [],
      included: tour.included || [],
      excluded: tour.excluded || [],
      rest_stops: (tour.routeMap?.stops || []).map(s => ({
        name: s.name,
        stopTime: s.stopTime,
        history: s.history,
        specialties: s.specialties,
        bestSellers: s.bestSellers
      })),
      departures: (tour.departures || []).map(d => ({
        departure_id: d.id,
        departure_date: d.departureDate,
        adult_price: d.adultPrice,
        child_price: d.childPrice,
        available_seats: d.availableSeats,
        vehicle_name: d.vehicleName,
        station_name: d.stationName
      }))
    };
  },

  check_availability({ departure_id, guests = 1 } = {}) {
    db.load();
    const requested = Math.max(1, Number(guests) || 1);
    let dep = TourModel.findDepartureById(departure_id);

    if (!dep && departure_id) {
      const norm = stripTones(departure_id);
      const allTours = TourModel.findAll({});
      const matchedTour = allTours.find(
        t => stripTones(t.destination).includes(norm) || stripTones(t.name).includes(norm)
      );
      if (matchedTour && matchedTour.departures?.length > 0) {
        dep = TourModel.findDepartureById(matchedTour.departures[0].id);
      }
    }

    if (!dep) {
      return {
        found: false,
        departure_id,
        is_available: false,
        available_seats: 0,
        requested_seats: requested,
        message: 'Hiện không có lịch khởi hành khớp với mã hoặc điểm đến yêu cầu.'
      };
    }

    return {
      found: true,
      departure_id: dep.id,
      tour_name: dep.tour?.name || '',
      departure_date: dep.departureDate,
      is_available: dep.availableSeats >= requested,
      available_seats: dep.availableSeats,
      max_seats: dep.maxSeats,
      requested_seats: requested,
      adult_price: dep.adultPrice,
      child_price: dep.childPrice,
      booking_deadline: dep.bookingDeadline
    };
  },

  get_refund_policy({ days_before_departure = null } = {}) {
    db.load();
    const policies = db.data.refundPolicies || [];
    let matchedRule = null;
    if (days_before_departure !== null && days_before_departure !== undefined && !isNaN(Number(days_before_departure))) {
      const days = Number(days_before_departure);
      const fakeDep = new Date(Date.now() + days * 86400000);
      matchedRule = calculateRefund(fakeDep, new Date(), 1000000, false, 0);
    }
    return {
      policies,
      company_cancelled_policy: 'Hoàn 100% toàn bộ số tiền đã nộp hoặc dời ngày khởi hành miễn phí (BR-03).',
      evaluated_for_days: days_before_departure,
      matched_percentage: matchedRule ? matchedRule.refundPercentage : null,
      matched_reason: matchedRule ? matchedRule.reason : null
    };
  },

  async create_hold(params = {}) {
    const depId = params.departure_id;
    const adults = Math.max(1, parseInt(params.adults || 1, 10));
    const children = Math.max(0, parseInt(params.children || 0, 10));
    if (!depId || !params.contact_name || !params.contact_phone) {
      return {
        created: false,
        code: 'MISSING_CONTACT_OR_DEPARTURE',
        message: 'Cần xác nhận lịch khởi hành, số lượng khách, họ tên và số điện thoại trước khi giữ chỗ.'
      };
    }

    const bk = await BookingModel.createHoldBooking({
      departureId: depId,
      adultsCount: adults,
      childrenCount: children,
      userId: params.user?.id || null,
      contactName: params.contact_name,
      contactPhone: params.contact_phone,
      contactEmail: params.contact_email || params.user?.email || ''
    });

    return {
      created: true,
      booking_id: bk.id,
      booking_code: bk.bookingCode,
      status: bk.status,
      seat_numbers: bk.seatNumbers,
      total_amount: bk.totalAmount,
      deposit_amount: bk.depositAmount,
      hold_expires_at: bk.holdExpiresAt,
      payment_checkout_url: `/checkout.html?code=${bk.bookingCode}`
    };
  },

  get_my_bookings({ booking_code = null, user = null } = {}) {
    if (booking_code) {
      const found = BookingModel.findById(String(booking_code).trim().toUpperCase());
      if (!found) {
        return { found: false, booking_code, message: `Không tìm thấy đơn ${booking_code}.` };
      }
      const isOwnerOrStaff =
        user &&
        (user.role === 'ADMIN' ||
          user.role === 'OPERATOR' ||
          found.userId === user.id ||
          (user.email && found.contactEmail?.toLowerCase() === user.email.toLowerCase()));

      // Bảo mật PII (Bảng 5.1): Che thông tin nhạy cảm nếu khách tra cứu nhanh bằng mã đơn khi chưa đăng nhập chủ sở hữu
      return {
        found: true,
        pii_masked: !isOwnerOrStaff,
        booking: {
          bookingCode: found.bookingCode,
          tourName: found.tour?.name || '',
          departureDate: found.departure?.departureDate || null,
          status: found.status,
          totalAmount: found.totalAmount,
          depositAmount: found.depositAmount,
          remainingAmount: found.remainingAmount,
          seatNumbers: found.seatNumbers || [],
          contactName: isOwnerOrStaff ? found.contactName : `${(found.contactName || 'Khách').split(' ')[0]} ***`,
          contactPhone: isOwnerOrStaff ? found.contactPhone : maskPII(found.contactPhone),
          contactEmail: isOwnerOrStaff ? found.contactEmail : maskPII(found.contactEmail),
          guideName: isOwnerOrStaff ? found.guide?.fullName || null : null
        }
      };
    }

    if (!user || !user.id || user.role === 'GUEST') {
      return {
        found: false,
        requires_login: true,
        message: 'Vui lòng đăng nhập tài khoản hoặc cung cấp mã đơn (VD: MY261201) để tra cứu.'
      };
    }

    const list = BookingModel.findAll({ userId: user.id, userEmail: user.email });
    return {
      found: list.length > 0,
      count: list.length,
      bookings: list.slice(0, 5).map(b => ({
        bookingCode: b.bookingCode,
        tourName: b.tour?.name || '',
        departureDate: b.departure?.departureDate || null,
        status: b.status,
        depositAmount: b.depositAmount,
        totalAmount: b.totalAmount,
        seatNumbers: b.seatNumbers || []
      }))
    };
  },

  request_custom_tour(params = {}) {
    if (!params.destination || !params.contact_phone) {
      return {
        created: false,
        message: 'Vui lòng cung cấp điểm đến mong muốn và số điện thoại liên hệ để điều hành gửi báo giá.'
      };
    }
    const created = CustomTourModel.create({
      userId: params.user?.id || null,
      destination: params.destination,
      estimatedDate: params.estimated_date || 'Linh hoạt',
      durationDays: parseInt(params.duration_days, 10) || 3,
      guestsCount: String(params.guests || 'Đoàn riêng'),
      budget: String(params.budget || 'Theo báo giá điều hành'),
      requirements: params.notes || 'Yêu cầu từ trợ lý Mây AI',
      contactName: params.contact_name || params.user?.fullName || 'Khách hàng Mây AI',
      contactPhone: params.contact_phone,
      contactEmail: params.contact_email || params.user?.email || ''
    });
    return {
      created: true,
      request_code: created.requestCode,
      status: created.status,
      destination: created.destination
    };
  },

  async executeTool(toolName, args = {}, context = {}) {
    switch (toolName) {
      case 'find_best_vehicle_trips':
        return this.find_best_vehicle_trips(args);
      case 'search_tours':
        return this.search_tours(args);
      case 'get_tour_detail':
        return this.get_tour_detail(args);
      case 'check_availability':
        return this.check_availability(args);
      case 'get_refund_policy':
        return this.get_refund_policy(args);
      case 'create_hold':
        return await this.create_hold({ ...args, user: context.user });
      case 'get_my_bookings':
        return this.get_my_bookings({ ...args, user: context.user });
      case 'request_custom_tour':
        return this.request_custom_tour({ ...args, user: context.user });
      default:
        return { error: `Unknown tool: ${toolName}` };
    }
  }
};

module.exports = ChatbotToolsService;

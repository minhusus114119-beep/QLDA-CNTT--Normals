/**
 * Script Seed Dữ Liệu Mẫu Ban Đầu (Seed Data)
 * Nạp 9 tour thực tế, các lịch khởi hành, hướng dẫn viên, booking mẫu và chính sách hoàn tiền
 */

const db = require('../config/database');
const crypto = require('crypto');

function hash(pwd) {
  return crypto.createHash('sha256').update(pwd).digest('hex');
}

function runSeed() {
  console.log('[SEED] Đang khởi tạo dữ liệu mẫu...');

  // 1. Tài khoản mẫu
  db.data.users = [
    {
      id: 'usr-admin-01',
      email: 'admin@tourbooking.vn',
      passwordHash: hash('admin123'),
      fullName: 'Quản Trị Viên (Chủ Doanh Nghiệp)',
      phone: '0901112222',
      role: 'ADMIN',
      createdAt: new Date().toISOString()
    },
    {
      id: 'usr-operator-01',
      email: 'dieuhanh@tourbooking.vn',
      passwordHash: hash('operator123'),
      fullName: 'Nguyễn Văn Điều Hành',
      phone: '0903334444',
      role: 'OPERATOR',
      createdAt: new Date().toISOString()
    },
    {
      id: 'usr-guide-01',
      email: 'hdv.tuan@tourbooking.vn',
      passwordHash: hash('guide123'),
      fullName: 'Trần Anh Tuấn (HDV)',
      phone: '0905556666',
      role: 'GUIDE',
      createdAt: new Date().toISOString()
    },
    {
      id: 'usr-guide-02',
      email: 'hdv.linh@tourbooking.vn',
      passwordHash: hash('guide123'),
      fullName: 'Lê Hoàng Linh (HDV)',
      phone: '0907778888',
      role: 'GUIDE',
      createdAt: new Date().toISOString()
    },
    {
      id: 'usr-customer-01',
      email: 'khachhang@gmail.com',
      passwordHash: hash('customer123'),
      fullName: 'Phạm Minh Anh',
      phone: '0918889999',
      role: 'CUSTOMER',
      createdAt: new Date().toISOString()
    }
  ];

  // 2. Hồ sơ Hướng dẫn viên
  db.data.guides = [
    {
      id: 'guide-01',
      userId: 'usr-guide-01',
      fullName: 'Trần Anh Tuấn',
      languages: ['Tiếng Việt', 'Tiếng Anh'],
      bio: '8 năm kinh nghiệm tour trekking, khám phá vùng cao Tây Bắc và Tây Nguyên.',
      phone: '0905556666',
      rating: 4.9
    },
    {
      id: 'guide-02',
      userId: 'usr-guide-02',
      fullName: 'Lê Hoàng Linh',
      languages: ['Tiếng Việt', 'Tiếng Pháp'],
      bio: 'Chuyên gia văn hóa miền Trung và các tour nghỉ dưỡng biển đảo Phú Quốc, Côn Đảo.',
      phone: '0907778888',
      rating: 4.8
    },
    {
      id: 'guide-03',
      userId: 'usr-operator-01',
      fullName: 'Vũ Quốc Bảo',
      languages: ['Tiếng Việt'],
      bio: 'Chuyên tour sông nước miền Tây và cẩm nang ẩm thực Nam Bộ.',
      phone: '0903334444',
      rating: 4.7
    }
  ];

  // 3. Danh sách 9 Tour thực tế
  db.data.tours = [
    {
      id: 'tour-dalat-3n2d',
      name: 'Đà Lạt - Săn Mây Cầu Đất & Bản Tình Ca Phố Núi',
      slug: 'da-lat-san-may-cau-dat-3n2d',
      destination: 'Đà Lạt',
      durationDays: 3,
      durationNights: 2,
      basePrice: 3200000,
      featuredImage: 'https://images.unsplash.com/photo-1544644181-1484b3fdfc62?w=800',
      description: 'Hành trình đón bình minh đồi chè Cầu Đất, khám phá vườn thú Zoodoo, Chợ Đêm và thưởng thức lẩu gà lá é trứ danh.',
      itinerary: [
        { day: 1, title: 'Đón khách sân bay Liên Khương - Dinh Bảo Đại - Chợ Đêm Đà Lạt' },
        { day: 2, title: 'Săn mây Cầu Đất - Vườn thú thân thiện Zoodoo - Ga Đà Lạt' },
        { day: 3, title: 'Chùa Linh Phước (Ve Chai) - Mua sắm mứt đặc sản - Tiễn sân bay' }
      ],
      included: ['Xe du lịch đưa đón đời mới', 'Khách sạn 3 sao trung tâm', 'Các bữa ăn theo lịch trình', 'Bảo hiểm du lịch 50tr/vụ'],
      excluded: ['Vé máy bay khứ hồi', 'Chi phí cá nhân', 'Tiền tip HDV']
    },
    {
      id: 'tour-phuquoc-4n3d',
      name: 'Phú Quốc - Thiên Đường Đảo Ngọc & Cano 4 Đảo',
      slug: 'phu-quoc-cano-4-dao-4n3d',
      destination: 'Phú Quốc',
      durationDays: 4,
      durationNights: 3,
      basePrice: 4890000,
      featuredImage: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800',
      description: 'Trải nghiệm lặn ngắm san hô bằng cano cao tốc tại Hòn Mây Rút, Hòn Gầm Ghì, hoàng hôn Sunset Sanato và Grand World không ngủ.',
      itinerary: [
        { day: 1, title: 'Đón sân bay Phú Quốc - Check-in Sunset Sanato ngắm hoàng hôn' },
        { day: 2, title: 'Cano cao tốc khám phá 4 đảo - Công viên san hô - Cáp treo Hòn Thơm' },
        { day: 3, title: 'Thành phố không ngủ Grand World - Show diễn Tinh hoa Việt Nam' },
        { day: 4, title: 'Làng chài Hàm Ninh - Cơ sở nuôi cấy ngọc trai - Tiễn sân bay' }
      ],
      included: ['Cano 4 đảo + Flycam chụp ảnh', 'Resort 4 sao có hồ bơi', 'Ăn hải sản tươi sống', 'Vé cáp treo Hòn Thơm'],
      excluded: ['Vé máy bay', 'Dịch vụ đi bộ dưới đáy biển', 'Chi phí minibar']
    },
    {
      id: 'tour-sapa-3n2d',
      name: 'Sapa - Chinh Phục Đỉnh Fansipan & Bản Cát Cát',
      slug: 'sapa-fansipan-cat-cat-3n2d',
      destination: 'Sapa',
      durationDays: 3,
      durationNights: 2,
      basePrice: 2850000,
      featuredImage: 'https://images.unsplash.com/photo-1528127269322-539801943592?w=800',
      description: 'Chinh phục nóc nhà Đông Dương Fansipan huyền thoại, ngắm ruộng bậc thang Mường Hoa và giao lưu văn hóa dân tộc H\'Mông.',
      itinerary: [
        { day: 1, title: 'Hà Nội - Sapa bằng xe Limousine - Thăm Bản Cát Cát' },
        { day: 2, title: 'Chinh phục Cáp treo Fansipan - Đèo Ô Quy Hồ ngắm hoàng hôn' },
        { day: 3, title: 'Núi Hàm Rồng - Mua sắm chợ phiên Sapa - Trở về Hà Nội' }
      ],
      included: ['Xe Limousine khứ hồi Hà Nội - Sapa', 'Khách sạn view núi', 'Vé tham quan Cát Cát, Hàm Rồng', 'Hướng dẫn viên địa phương'],
      excluded: ['Vé cáp treo Fansipan', 'Tàu hỏa leo núi', 'Đồ uống gọi thêm']
    },
    {
      id: 'tour-hagiang-3n2d',
      name: 'Hà Giang - Mã Pí Lèng & Đi Thuyền Hẻm Tu Sản',
      slug: 'ha-giang-ma-pi-leng-tu-san-3n2d',
      destination: 'Hà Giang',
      durationDays: 3,
      durationNights: 2,
      basePrice: 2950000,
      featuredImage: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=800',
      description: 'Cung đường phượt huyền thoại qua Cổng trời Quản Bạ, Rừng thông Yên Minh, Cột cờ Lũng Cú và hẻm vực Tu Sản sâu nhất Đông Nam Á.',
      itinerary: [
        { day: 1, title: 'Hà Giang - Quản Bạ - Rừng Thông Yên Minh - Phố Cổ Đồng Văn' },
        { day: 2, title: 'Cột Cờ Lũng Cú - Đèo Mã Pí Lèng - Du thuyền ngắm Hẻm Tu Sản' },
        { day: 3, title: 'Dinh Thự Vua Mèo - Dốc Thẩm Mã - Trở về thành phố Hà Giang' }
      ],
      included: ['Xe máy/ô tô du lịch chuyên tuyến', 'Homestay bản sắc địa phương', 'Thuyền trên sông Nho Quế', 'Áo cờ đỏ sao vàng'],
      excluded: ['Tiêu dùng cá nhân', 'Bia rượu ngoài tiêu chuẩn']
    },
    {
      id: 'tour-danang-3n2d',
      name: 'Đà Nẵng - Bà Nà Hills - Phố Cổ Hội An',
      slug: 'da-nang-ba-na-hoi-an-3n2d',
      destination: 'Đà Nẵng',
      durationDays: 3,
      durationNights: 2,
      basePrice: 3450000,
      featuredImage: 'https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?w=800',
      description: 'Check-in Cầu Vàng Bàn Tay Khổng Lồ tại Bà Nà Hills, tắm biển Mỹ Khê và thả đèn hoa đăng lung linh trên sông Hoài phố cổ Hội An.',
      itinerary: [
        { day: 1, title: 'Đón sân bay Đà Nẵng - Bán đảo Sơn Trà - Check-in Khách sạn Mỹ Khê' },
        { day: 2, title: 'Bà Nà Hills - Cầu Vàng - Chiều di chuyển Phố cổ Hội An lung linh đèn lồng' },
        { day: 3, title: 'Ngũ Hành Sơn - Làng đá mỹ nghệ Non Nước - Tiễn sân bay' }
      ],
      included: ['Vé trọn gói Cáp treo Bà Nà', 'Khách sạn 4 sao gần biển', 'Thuyền thả hoa đăng Hội An', 'Xe đưa đón chất lượng cao'],
      excluded: ['Vé máy bay', 'Show Ký Ức Hội An', 'Bảo tàng tượng sáp Bà Nà']
    },
    {
      id: 'tour-condao-3n2d',
      name: 'Côn Đảo - Dấu Ấn Lịch Sử & Lặn Ngắm Rùa Biển',
      slug: 'con-dao-di-tich-bien-dao-3n2d',
      destination: 'Côn Đảo',
      durationDays: 3,
      durationNights: 2,
      basePrice: 5100000,
      featuredImage: 'https://images.unsplash.com/photo-1540555700478-4be289fbecef?w=800',
      description: 'Hành trình tâm linh viếng mộ Nữ anh hùng Võ Thị Sáu, tham quan Hệ thống Nhà tù Côn Đảo và bãi biển Đầm Trầu hoang sơ tuyệt đẹp.',
      itinerary: [
        { day: 1, title: 'Bay đến Côn Đảo - Miếu Bà Phi Yến - Đêm viếng Nghĩa trang Hàng Dương' },
        { day: 2, title: 'Trại tù Phú Hải - Chuồng Cọp Pháp, Mỹ - Tắm biển Bãi Nhát ngắm hoàng hôn' },
        { day: 3, title: 'Bãi biển Đầm Trầu xem máy bay hạ cánh - Mua hải sản chợ Côn Đảo - Tiễn sân bay' }
      ],
      included: ['Lễ viếng tâm linh đêm Hàng Dương', 'Resort sát biển', 'Xe đón tiễn sân bay Cỏ Ống', 'Vé tham quan di tích lịch sử'],
      excluded: ['Vé máy bay', 'Đồ lễ riêng của khách', 'Chi phí giặt là']
    },
    {
      id: 'tour-mientay-2n1d',
      name: 'Miền Tây - Chợ Nổi Cái Răng & Vườn Trái Cây Miệt Vườn',
      slug: 'mien-tay-cho-noi-cai-rang-2n1d',
      destination: 'Cần Thơ',
      durationDays: 2,
      durationNights: 1,
      basePrice: 1650000,
      featuredImage: 'https://images.unsplash.com/photo-1596422846543-75c6fc197f07?w=800',
      description: 'Khám phá văn hóa chợ nổi đặc trưng sông nước Nam Bộ, chèo xuồng ba lá len lỏi rặng dừa nước và thưởng thức trái cây chín cây ăn thỏa thích.',
      itinerary: [
        { day: 1, title: 'TP.HCM - Mỹ Tho - Bến Tre chèo xuồng ba lá - Check-in Cần Thơ Ninh Kiều' },
        { day: 2, title: 'Sáng sớm du thuyền Chợ nổi Cái Răng - Vườn trái cây Mỹ Khánh - Về lại TP.HCM' }
      ],
      included: ['Xe du lịch máy lạnh suốt tuyến', 'Khách sạn 3 sao bến Ninh Kiều', 'Thuyền chợ nổi + đờn ca tài tử', 'Ăn cá lóc nướng trui'],
      excluded: ['Tiền tip', 'Mua sắm đặc sản cá nhân']
    },
    {
      id: 'tour-quynhon-3n2d',
      name: 'Quy Nhơn - Kỳ Co - Eo Gió - Maldives Việt Nam',
      slug: 'quy-nhon-ky-co-eo-gio-3n2d',
      destination: 'Quy Nhơn',
      durationDays: 3,
      durationNights: 2,
      basePrice: 3100000,
      featuredImage: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=800',
      description: 'Nước biển trong vắt hai màu tại Bãi tắm Kỳ Co, con đường ven biển ngoạn mục tại Eo Gió và viếng Tượng Phật đôi cao nhất Việt Nam.',
      itinerary: [
        { day: 1, title: 'Đón sân bay Phù Cát - Ghềnh Ráng Tiên Sa - Mộ Hàn Mặc Tử' },
        { day: 2, title: 'Cano sang bãi Kỳ Co - Lặn san hô Hòn Sẹo - Con đường đi bộ Eo Gió' },
        { day: 3, title: 'Tháp Đôi Chăm Pa - Chợ Đầm Quy Nhơn - Tiễn sân bay' }
      ],
      included: ['Cano cao tốc Kỳ Co', 'Khách sạn view biển Quy Nhơn', 'Bữa trưa 8 món hải sản tươi ngon', 'Vé tham quan'],
      excluded: ['Vé máy bay', 'Trò chơi mô tô nước', 'Chi tiêu cá nhân']
    },
    {
      id: 'tour-ninhbinh-2n1d',
      name: 'Ninh Bình - Tràng An Bái Đính & Tuyệt Tình Cốc',
      slug: 'ninh-binh-trang-an-bai-dinh-2n1d',
      destination: 'Ninh Bình',
      durationDays: 2,
      durationNights: 1,
      basePrice: 1950000,
      featuredImage: 'https://images.unsplash.com/photo-1528127269322-539801943592?w=800',
      description: 'Di sản thế giới Tràng An với quần thể hang động kỳ vĩ, chùa Bái Đính linh thiêng và chinh phục Đỉnh Ngọa Long tại Hang Múa.',
      itinerary: [
        { day: 1, title: 'Hà Nội - Cố Đô Hoa Lư - Leo Hang Múa ngắm toàn cảnh Tam Cốc' },
        { day: 2, title: 'Chùa Bái Đính - Thuyền nan khám phá Quần thể Tràng An - Về Hà Nội' }
      ],
      included: ['Xe Limousine khứ hồi từ Hà Nội', 'Thuyền nan Tràng An 3 tiếng', 'Khách sạn sinh thái Ninh Bình', 'Đặc sản thịt dê cơm cháy'],
      excluded: ['Vé xe điện Bái Đính', 'Đồ uống gọi thêm']
    }
  ];

  // 4. Lịch Khởi Hành (Departures) - Mỗi tour 3-5 lịch
  db.data.departures = [
    // Đà Lạt
    {
      id: 'dep-dl-01',
      tourId: 'tour-dalat-3n2d',
      departureDate: '2026-12-10T07:00:00Z',
      returnDate: '2026-12-12T18:00:00Z',
      adultPrice: 3200000,
      childPrice: 2240000,
      maxSeats: 16,
      minSeats: 6,
      bookingDeadline: '2026-12-03T23:59:59Z',
      status: 'OPEN'
    },
    {
      id: 'dep-dl-02',
      tourId: 'tour-dalat-3n2d',
      departureDate: '2026-12-18T07:00:00Z',
      returnDate: '2026-12-20T18:00:00Z',
      adultPrice: 3200000,
      childPrice: 2240000,
      maxSeats: 16,
      minSeats: 6,
      bookingDeadline: '2026-12-11T23:59:59Z',
      status: 'OPEN'
    },
    {
      id: 'dep-dl-03',
      tourId: 'tour-dalat-3n2d',
      departureDate: '2026-12-25T07:00:00Z',
      returnDate: '2026-12-27T18:00:00Z',
      adultPrice: 3500000,
      childPrice: 2450000,
      maxSeats: 20,
      minSeats: 8,
      bookingDeadline: '2026-12-18T23:59:59Z',
      status: 'OPEN'
    },

    // Phú Quốc
    {
      id: 'dep-pq-01',
      tourId: 'tour-phuquoc-4n3d',
      departureDate: '2026-12-12T08:00:00Z',
      returnDate: '2026-12-15T17:00:00Z',
      adultPrice: 4890000,
      childPrice: 3420000,
      maxSeats: 18,
      minSeats: 8,
      bookingDeadline: '2026-12-05T23:59:59Z',
      status: 'OPEN'
    },
    {
      id: 'dep-pq-02',
      tourId: 'tour-phuquoc-4n3d',
      departureDate: '2026-12-24T08:00:00Z',
      returnDate: '2026-12-27T17:00:00Z',
      adultPrice: 5390000,
      childPrice: 3770000,
      maxSeats: 20,
      minSeats: 8,
      bookingDeadline: '2026-12-17T23:59:59Z',
      status: 'OPEN'
    },

    // Sapa
    {
      id: 'dep-sp-01',
      tourId: 'tour-sapa-3n2d',
      departureDate: '2026-12-08T06:30:00Z',
      returnDate: '2026-12-10T19:00:00Z',
      adultPrice: 2850000,
      childPrice: 1995000,
      maxSeats: 15,
      minSeats: 6,
      bookingDeadline: '2026-12-01T23:59:59Z',
      status: 'OPEN'
    },
    {
      id: 'dep-sp-02',
      tourId: 'tour-sapa-3n2d',
      departureDate: '2026-12-20T06:30:00Z',
      returnDate: '2026-12-22T19:00:00Z',
      adultPrice: 2850000,
      childPrice: 1995000,
      maxSeats: 15,
      minSeats: 6,
      bookingDeadline: '2026-12-13T23:59:59Z',
      status: 'OPEN'
    },

    // Hà Giang
    {
      id: 'dep-hg-01',
      tourId: 'tour-hagiang-3n2d',
      departureDate: '2026-12-15T06:00:00Z',
      returnDate: '2026-12-17T20:00:00Z',
      adultPrice: 2950000,
      childPrice: 2065000,
      maxSeats: 14,
      minSeats: 6,
      bookingDeadline: '2026-12-08T23:59:59Z',
      status: 'OPEN'
    },

    // Đà Nẵng
    {
      id: 'dep-dn-01',
      tourId: 'tour-danang-3n2d',
      departureDate: '2026-12-14T07:30:00Z',
      returnDate: '2026-12-16T18:00:00Z',
      adultPrice: 3450000,
      childPrice: 2415000,
      maxSeats: 20,
      minSeats: 8,
      bookingDeadline: '2026-12-07T23:59:59Z',
      status: 'OPEN'
    }
  ];

  // 5. Booking mẫu
  db.data.bookings = [
    {
      id: 'bk-demo-01',
      bookingCode: 'BK-20261125-001',
      userId: 'usr-customer-01',
      departureId: 'dep-dl-01',
      adultsCount: 2,
      childrenCount: 0,
      totalAmount: 6400000,
      depositAmount: 1920000,
      remainingAmount: 4480000,
      status: 'DEPOSITED',
      holdExpiresAt: new Date(Date.now() - 3600000).toISOString(),
      contactName: 'Phạm Minh Anh',
      contactPhone: '0918889999',
      contactEmail: 'khachhang@gmail.com',
      notes: 'Phòng 1 giường lớn view đồi thông',
      createdAt: new Date().toISOString()
    }
  ];

  // 6. Giao dịch thanh toán mẫu
  db.data.payments = [
    {
      id: 'pay-01',
      bookingId: 'bk-demo-01',
      transactionId: 'TXN-PAYOS-99887711',
      paymentType: 'DEPOSIT',
      gateway: 'PAYOS',
      amount: 1920000,
      status: 'SUCCESS',
      createdAt: new Date().toISOString()
    }
  ];

  // 7. Chính sách hoàn tiền
  db.data.refundPolicies = [
    { minDaysBeforeDeparture: 16, maxDaysBeforeDeparture: 999, refundPercentage: 100, description: 'Hủy trước trên 15 ngày: Hoàn 100% trừ phí cổng' },
    { minDaysBeforeDeparture: 8, maxDaysBeforeDeparture: 15, refundPercentage: 70, description: 'Hủy từ 8 đến 15 ngày trước ngày đi: Hoàn 70%' },
    { minDaysBeforeDeparture: 3, maxDaysBeforeDeparture: 7, refundPercentage: 30, description: 'Hủy từ 3 đến 7 ngày trước ngày đi: Hoàn 30%' },
    { minDaysBeforeDeparture: 0, maxDaysBeforeDeparture: 2, refundPercentage: 0, description: 'Hủy dưới 3 ngày hoặc không đến: Không hoàn lại tiền' }
  ];

  db.save();
  console.log('[SEED] Hoàn tất nạp dữ liệu mẫu!');
  console.log(`- ${db.data.users.length} Người dùng (Admin, Operator, Guide, Customer)`);
  console.log(`- ${db.data.tours.length} Tour du lịch đặc sắc`);
  console.log(`- ${db.data.departures.length} Lịch khởi hành`);
  console.log(`- ${db.data.guides.length} Hướng dẫn viên`);
}

if (require.main === module) {
  runSeed();
}

module.exports = { runSeed };

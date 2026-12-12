/**
 * Script Seed Dữ Liệu Mẫu Ban Đầu (Đồng bộ với giao diện Mây / Figma)
 */

const db = require('../config/database');
const crypto = require('crypto');

function hash(pwd) {
  return crypto.createHash('sha256').update(pwd).digest('hex');
}

function runSeed() {
  console.log('[SEED] Đang khởi tạo dữ liệu mẫu Mây Travel...');

  // 1. Tài khoản mẫu
  db.data.users = [
    {
      id: 'usr-admin-01',
      email: 'admin@maytravel.vn',
      passwordHash: hash('admin123'),
      fullName: 'Linh Nguyễn · Quản trị',
      phone: '0901112222',
      role: 'ADMIN',
      createdAt: new Date().toISOString()
    },
    {
      id: 'usr-operator-01',
      email: 'dieuhanh@maytravel.vn',
      passwordHash: hash('operator123'),
      fullName: 'Linh Nguyễn · Điều hành',
      phone: '0903334444',
      role: 'OPERATOR',
      createdAt: new Date().toISOString()
    },
    {
      id: 'usr-guide-01',
      email: 'hainam@maytravel.vn',
      passwordHash: hash('guide123'),
      fullName: 'Trần Hải Nam',
      phone: '0905556666',
      role: 'GUIDE',
      guideId: 'guide-01',
      createdAt: new Date().toISOString()
    },
    {
      id: 'usr-guide-02',
      email: 'thuha@maytravel.vn',
      passwordHash: hash('guide123'),
      fullName: 'Lê Thu Hà',
      phone: '0907778888',
      role: 'GUIDE',
      guideId: 'guide-02',
      createdAt: new Date().toISOString()
    },
    {
      id: 'usr-guide-03',
      email: 'quocbao@maytravel.vn',
      passwordHash: hash('guide123'),
      fullName: 'Phạm Quốc Bảo',
      phone: '0903334444',
      role: 'GUIDE',
      guideId: 'guide-03',
      createdAt: new Date().toISOString()
    },
    {
      id: 'usr-guide-04',
      email: 'khanhlinh@maytravel.vn',
      passwordHash: hash('guide123'),
      fullName: 'Nguyễn Khánh Linh',
      phone: '0908889999',
      role: 'GUIDE',
      guideId: 'guide-04',
      createdAt: new Date().toISOString()
    },
    {
      id: 'usr-customer-01',
      email: 'minhanh@email.com',
      passwordHash: hash('customer123'),
      fullName: 'Nguyễn Minh Anh',
      phone: '090 123 4567',
      role: 'CUSTOMER',
      createdAt: new Date().toISOString()
    }
  ];

  // 2. Hướng dẫn viên (4 HDV như màn hình Figma 26)
  db.data.guides = [
    {
      id: 'guide-01',
      code: 'HDV001',
      userId: 'usr-guide-01',
      fullName: 'Trần Hải Nam',
      routes: 'Phú Quốc · Miền Tây',
      languages: ['Việt', 'Anh'],
      tripsPerMonth: 4,
      bio: 'Chuyên tuyến Phú Quốc & Miền Tây, 6 năm kinh nghiệm dẫn đoàn tự túc.',
      phone: '0905556666',
      rating: 4.9
    },
    {
      id: 'guide-02',
      code: 'HDV002',
      userId: 'usr-guide-02',
      fullName: 'Lê Thu Hà',
      routes: 'Đà Lạt · Tây Nguyên',
      languages: ['Việt', 'Anh'],
      tripsPerMonth: 3,
      bio: 'Am hiểu văn hóa Tây Nguyên, săn mây Cầu Đất và các điểm check-in bản địa.',
      phone: '0907778888',
      rating: 4.9
    },
    {
      id: 'guide-03',
      code: 'HDV003',
      userId: 'usr-guide-03',
      fullName: 'Phạm Quốc Bảo',
      routes: 'Hạ Long · Ninh Bình',
      languages: ['Việt', 'Trung'],
      tripsPerMonth: 4,
      bio: 'Chuyên gia du thuyền vịnh Hạ Long và di sản Tràng An.',
      phone: '0903334444',
      rating: 4.8
    },
    {
      id: 'guide-04',
      code: 'HDV004',
      userId: 'usr-guide-04',
      fullName: 'Nguyễn Khánh Linh',
      routes: 'Đà Nẵng · Hội An',
      languages: ['Việt', 'Anh'],
      tripsPerMonth: 2,
      bio: 'Nhiệt tình, chu đáo, chuyên tuyến di sản miền Trung.',
      phone: '0908889999',
      rating: 4.8
    }
  ];

  // 3. Danh sách Tour (Đồng bộ tên, giá, thời lượng theo Figma)
  db.data.tours = [
    {
      id: 'tour-phuquoc-3n2d',
      code: 'PQ03',
      name: 'Phú Quốc · Chạm biển xanh',
      slug: 'phu-quoc-cham-bien-xanh',
      destination: 'Phú Quốc',
      category: 'Biển đảo',
      departureCity: 'TP.HCM',
      durationDays: 3,
      durationNights: 2,
      basePrice: 4290000,
      rating: 4.9,
      reviewsCount: 128,
      bookedCustomersCount: 680,
      badge: 'BÁN CHẠY',
      status: 'Đang mở bán',
      featuredImage: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=900',
      description: 'Resort 4 sao · Xe đưa đón · Vé tham quan. Trải nghiệm cano 3 đảo, lặn ngắm san hô Bãi Sao và hoàng hôn đảo ngọc.',
      itinerary: [
        { day: 1, title: 'Đến đảo ngọc', subtitle: 'Đón sân bay · Check-in resort · Ngắm hoàng hôn' },
        { day: 2, title: 'Một ngày giữa biển xanh', subtitle: 'Cano 3 đảo · Lặn ngắm san hô · Bãi Sao' },
        { day: 3, title: 'Mang nắng về nhà', subtitle: 'Chợ Dương Đông · Đặc sản địa phương · Tiễn bay' }
      ],
      included: ['Resort 4 sao', 'Xe đưa đón', 'Vé tham quan', 'Cano 3 đảo'],
      excluded: ['Vé máy bay khứ hồi', 'Chi phí cá nhân']
    },
    {
      id: 'tour-phuquoc-daongoc',
      code: 'PQ04',
      name: 'Phú Quốc · Hành trình đảo ngọc',
      slug: 'phu-quoc-hanh-trinh-dao-ngoc',
      destination: 'Phú Quốc',
      category: 'Biển đảo',
      departureCity: 'TP.HCM',
      durationDays: 3,
      durationNights: 2,
      basePrice: 4690000,
      rating: 4.8,
      reviewsCount: 96,
      bookedCustomersCount: 410,
      badge: 'ĐƯỢC YÊU THÍCH',
      status: 'Đang mở bán',
      featuredImage: 'https://images.unsplash.com/photo-1559128010-7c1ad6e1b6a5?w=900',
      description: 'Hành trình khám phá cáp treo Hòn Thơm, Sunset Sanato và thưởng thức hải sản Hàm Ninh.',
      itinerary: [
        { day: 1, title: 'Chào đảo ngọc', subtitle: 'Đón sân bay · Sunset Sanato' },
        { day: 2, title: 'Cáp treo Hòn Thơm', subtitle: 'Công viên nước Aquatopia · Tắm biển' },
        { day: 3, title: 'Làng chài Hàm Ninh', subtitle: 'Đặc sản ngọc trai · Tiễn bay' }
      ],
      included: ['Resort 4 sao', 'Vé cáp treo Hòn Thơm', 'Xe đưa đón'],
      excluded: ['Vé máy bay khứ hồi', 'Chi phí cá nhân']
    },
    {
      id: 'tour-dalat-sanmay',
      code: 'DL03',
      name: 'Đà Lạt · Săn mây & rừng thông',
      slug: 'da-lat-san-may-rung-thong',
      destination: 'Đà Lạt',
      category: 'Núi rừng',
      departureCity: 'TP.HCM',
      durationDays: 3,
      durationNights: 2,
      basePrice: 3490000,
      rating: 4.9,
      reviewsCount: 112,
      bookedCustomersCount: 520,
      badge: 'PHỔ BIẾN',
      status: 'Đang mở bán',
      featuredImage: 'https://images.unsplash.com/photo-1544644181-1484b3fdfc62?w=900',
      description: 'Nhịp đi thư thả, săn mây Cầu Đất buổi sớm, dạo rừng thông và khám phá ẩm thực phố núi.',
      itinerary: [
        { day: 1, title: 'Thác Datanla & khám phá phố núi', subtitle: 'Đón đoàn · Check-in khách sạn · Chợ đêm' },
        { day: 2, title: 'Săn mây Cầu Đất & rừng thông', subtitle: 'Đồi chè Cầu Đất · Vườn hoa · Tiệm cà phê' },
        { day: 3, title: 'Chợ Đà Lạt & trở về TP.HCM', subtitle: 'Mua đặc sản · Tiễn đoàn về lại TP.HCM' }
      ],
      included: ['Xe đưa đón', 'Khách sạn 3 sao', 'Ăn theo lịch trình'],
      excluded: ['Chi phí cá nhân', 'Vé trò chơi tự chọn']
    },
    {
      id: 'tour-dalat-caudat',
      code: 'DL04',
      name: 'Đà Lạt · Cầu Đất & phố núi',
      slug: 'da-lat-cau-dat-pho-nui',
      destination: 'Đà Lạt',
      category: 'Núi rừng',
      departureCity: 'TP.HCM',
      durationDays: 3,
      durationNights: 2,
      basePrice: 3890000,
      rating: 4.8,
      reviewsCount: 84,
      bookedCustomersCount: 340,
      badge: '',
      status: 'Đang mở bán',
      featuredImage: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=900',
      description: 'Hợp nhóm bạn · Trải nghiệm đồi chè Cầu Đất, lưu trú homestay phong cách Bắc Âu giữa rừng thông.',
      itinerary: [
        { day: 1, title: 'Khởi hành lên cao nguyên', subtitle: 'Đón đoàn · Hồ Xuân Hương · BBQ tối' },
        { day: 2, title: 'Trải nghiệm đồi chè Cầu Đất', subtitle: 'Săn mây · Vườn dâu · Quán cà phê view rừng' },
        { day: 3, title: 'Phố núi bình yên', subtitle: 'Thiền viện Trúc Lâm · Về lại TP.HCM' }
      ],
      included: ['Xe Limousine', 'Boutique Hotel', 'BBQ tối giữa rừng thông'],
      excluded: ['Chi phí cá nhân']
    },
    {
      id: 'tour-danang-hoian',
      code: 'HA03',
      name: 'Đà Nẵng – Hội An',
      slug: 'da-nang-hoi-an',
      destination: 'Đà Nẵng',
      category: 'Văn hóa',
      departureCity: 'TP.HCM',
      durationDays: 3,
      durationNights: 2,
      basePrice: 3990000,
      rating: 4.9,
      reviewsCount: 105,
      bookedCustomersCount: 490,
      badge: 'VĂN HÓA',
      status: 'Đang mở bán',
      featuredImage: 'https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?w=900',
      description: 'Dạo bước phố cổ Hội An đèn lồng, check-in Cầu Vàng Bà Nà Hills và thưởng thức đặc sản miền Trung.',
      itinerary: [
        { day: 1, title: 'Chào Đà Nẵng biển xanh', subtitle: 'Sơn Trà · Biển Mỹ Khê · Cầu Rồng' },
        { day: 2, title: 'Bà Nà Hills & Phố cổ Hội An', subtitle: 'Cầu Vàng · Chùa Cầu · Thả hoa đăng sông Hoài' },
        { day: 3, title: 'Ngũ Hành Sơn & tạm biệt', subtitle: 'Làng đá Non Nước · Đặc sản miền Trung' }
      ],
      included: ['Khách sạn 4 sao', 'Vé cáp treo Bà Nà', 'Thuyền hoa đăng Hội An'],
      excluded: ['Vé máy bay khứ hồi']
    },
    {
      id: 'tour-halong-duthuyen',
      code: 'HL02',
      name: 'Hạ Long · Du thuyền vịnh ngọc',
      slug: 'ha-long-du-thuyen-vinh-ngoc',
      destination: 'Hạ Long',
      category: 'Biển đảo',
      departureCity: 'Hà Nội',
      durationDays: 2,
      durationNights: 1,
      basePrice: 3790000,
      rating: 4.9,
      reviewsCount: 74,
      bookedCustomersCount: 290,
      badge: 'NGHỈ DƯỠNG',
      status: 'Đang mở bán',
      featuredImage: 'https://images.unsplash.com/photo-1528127269322-539801943592?w=900',
      description: 'Trải nghiệm ngủ đêm trên du thuyền vịnh Hạ Long, chèo kayak hang Luồn và đón bình minh trên boong tàu.',
      itinerary: [
        { day: 1, title: 'Lên du thuyền vịnh Hạ Long', subtitle: 'Hang Sửng Sốt · Chèo kayak · Tiệc hoàng hôn' },
        { day: 2, title: 'Bình minh trên vịnh di sản', subtitle: 'Đảo Ti Tốp · Bữa trưa hải sản · Về Hà Nội' }
      ],
      included: ['Du thuyền 5 sao', 'Chèo kayak', 'Các bữa ăn hải sản'],
      excluded: ['Đồ uống trên tàu']
    },
    {
      id: 'tour-ninhbinh-disan',
      code: 'NB02',
      name: 'Ninh Bình · Miền di sản',
      slug: 'ninh-binh-mien-di-san',
      destination: 'Ninh Bình',
      category: 'Văn hóa',
      departureCity: 'Hà Nội',
      durationDays: 2,
      durationNights: 1,
      basePrice: 2490000,
      rating: 4.7,
      reviewsCount: 52,
      bookedCustomersCount: 180,
      badge: '',
      status: 'Đang mở bán',
      featuredImage: 'https://images.unsplash.com/photo-1596422846543-75c6fc197f07?w=900',
      description: 'Ngồi thuyền nan Tràng An, viếng chùa Bái Đính và ngắm toàn cảnh Tam Cốc từ đỉnh Hang Múa.',
      itinerary: [
        { day: 1, title: 'Hoa Lư & Hang Múa', subtitle: 'Cố đô Hoa Lư · Đỉnh Ngọa Long' },
        { day: 2, title: 'Quần thể Tràng An', subtitle: 'Thuyền nan Tràng An · Chùa Bái Đính' }
      ],
      included: ['Xe Limousine', 'Thuyền Tràng An', 'Đặc sản dê núi'],
      excluded: ['Chi phí cá nhân']
    },
    {
      id: 'tour-quynhon-biengoi',
      code: 'QN03',
      name: 'Quy Nhơn · Mùa biển gọi',
      slug: 'quy-nhon-mua-bien-goi',
      destination: 'Quy Nhơn',
      category: 'Biển đảo',
      departureCity: 'TP.HCM',
      durationDays: 3,
      durationNights: 2,
      basePrice: 3690000,
      rating: 4.8,
      reviewsCount: 64,
      bookedCustomersCount: 210,
      badge: '',
      status: 'Đang mở bán',
      featuredImage: 'https://images.unsplash.com/photo-1540555700478-4be289fbecef?w=900',
      description: 'Tắm biển Kỳ Co nước trong vắt, dạo bộ cung đường biển Eo Gió và thưởng thức hải sản Nhơn Lý.',
      itinerary: [
        { day: 1, title: 'Phố biển Quy Nhơn', subtitle: 'Ghềnh Ráng · Đồi thi nhân' },
        { day: 2, title: 'Kỳ Co & Eo Gió', subtitle: 'Cano Kỳ Co · Lặn san hô · Eo Gió' },
        { day: 3, title: 'Tháp Đôi & tạm biệt', subtitle: 'Chợ Đầm Quy Nhơn · Tiễn bay' }
      ],
      included: ['Cano Kỳ Co', 'Khách sạn sát biển', 'Bữa hải sản'],
      excluded: ['Vé máy bay khứ hồi']
    },
    {
      id: 'tour-nhatrang-bienxanh',
      code: 'NT03',
      name: 'TP.HCM – Nha Trang · Biển xanh & Dốc Lết',
      slug: 'tphcm-nha-trang-bien-xanh',
      destination: 'Nha Trang',
      category: 'Biển đảo',
      departureCity: 'TP. Hồ Chí Minh',
      durationDays: 3,
      durationNights: 2,
      basePrice: 3590000,
      rating: 4.9,
      reviewsCount: 142,
      bookedCustomersCount: 540,
      badge: 'TUYẾN XE MỚI',
      status: 'Đang mở bán',
      featuredImage: 'https://images.unsplash.com/photo-1519046904884-53103b34b206?w=900',
      description: 'Hành trình xe Limousine giường phòng cao cấp từ TP.HCM đi Nha Trang theo tuyến cao tốc mới, dừng chân thưởng thức sữa bò Long Thành, tắm biển Dốc Lết và lặn san hô Hòn Mun.',
      itinerary: [
        { day: 1, title: 'TP.HCM – Long Thành – Nha Trang', subtitle: '06:30 khởi hành · Nghỉ trạm Bò Long Thành · Check-in biển Trần Phú' },
        { day: 2, title: 'Vịnh Nha Trang & Hòn Mun', subtitle: 'Cano 3 đảo · Lặn ngắm san hô · Tắm bùn khoáng' },
        { day: 3, title: 'Chợ Đầm – Cam Ranh – TP.HCM', subtitle: 'Mua đặc sản yến sào · Ghé trạm Cam Ranh · Về lại TP.HCM' }
      ],
      included: ['Xe Limousine giường phòng 22 chỗ', 'Khách sạn 4 sao gần biển', 'Vé tham quan & Cano', 'Nước suối & khăn lạnh trên xe'],
      excluded: ['Chi phí cá nhân', 'Dịch vụ tắm bùn nâng cao'],
      routeMap: {
        isFixedRoute: true,
        routeName: 'Tuyến cố định: BX Miền Đông Mới → Cao tốc LT–DG → Phan Thiết → Vĩnh Hảo → Cam Lâm → Nha Trang',
        origin: { name: 'Bến xe Miền Đông Mới (TP.HCM)', lat: 10.8794, lng: 106.8143 },
        destination: { name: 'Bến xe Phía Nam Nha Trang', lat: 12.2388, lng: 109.1967 },
        distanceKm: 415,
        estimatedDuration: '7 giờ 00 phút',
        polyline: [
          [10.8794, 106.8143],
          [10.8350, 106.8850],
          [10.7850, 107.0150],
          [10.9460, 107.1450],
          [10.9280, 107.5200],
          [10.9804, 108.1120],
          [11.2150, 108.4850],
          [11.5640, 108.8900],
          [11.9214, 109.1591],
          [12.1150, 109.1680],
          [12.2388, 109.1967]
        ],
        trafficSegments: [
          {
            id: 'seg-nt-1',
            name: 'BX Miền Đông Mới → Nút giao Long Thành',
            status: 'JAM',
            label: 'Kẹt xe',
            speedKmh: 25,
            delayMinutes: 15,
            coords: [
              [10.8794, 106.8143],
              [10.8350, 106.8850],
              [10.7850, 107.0150]
            ]
          },
          {
            id: 'seg-nt-2',
            name: 'Cao tốc Long Thành – Dầu Giây → Phan Thiết',
            status: 'CLEAR',
            label: 'Không kẹt xe',
            speedKmh: 90,
            delayMinutes: 0,
            coords: [
              [10.7850, 107.0150],
              [10.9460, 107.1450],
              [10.9280, 107.5200],
              [10.9804, 108.1120]
            ]
          },
          {
            id: 'seg-nt-3',
            name: 'Cao tốc Vĩnh Hảo – Cam Lâm → Trạm Cam Ranh',
            status: 'CLEAR',
            label: 'Không kẹt xe',
            speedKmh: 85,
            delayMinutes: 0,
            coords: [
              [10.9804, 108.1120],
              [11.2150, 108.4850],
              [11.5640, 108.8900],
              [11.9214, 109.1591]
            ]
          },
          {
            id: 'seg-nt-4',
            name: 'Cửa ngõ Cam Ranh → BX Phía Nam Nha Trang',
            status: 'MODERATE',
            label: 'Có thể kẹt xe',
            speedKmh: 40,
            delayMinutes: 8,
            coords: [
              [11.9214, 109.1591],
              [12.1150, 109.1680],
              [12.2388, 109.1967]
            ]
          }
        ],
        stops: [
          {
            id: 'stop-longthanh',
            name: 'Trạm dừng chân Bò Sữa Long Thành',
            shortName: 'Trạm Bò Long Thành',
            lat: 10.7850,
            lng: 107.0150,
            stopTime: '07:30 – 07:50',
            durationMinutes: 20,
            kmFromStart: 38,
            image: 'https://images.unsplash.com/photo-1500595046743-cd271d694d30?w=700',
            history: 'Hình thành từ đầu những năm 1990 gắn với nông trường chăn nuôi bò sữa lâu đời tại Long Thành, Đồng Nai. Đây là trạm dừng chân quen thuộc bậc nhất trên tuyến TP.HCM – Nha Trang, phục vụ hơn 5.000 lượt khách du lịch mỗi ngày trước khi xe vào cao tốc Phan Thiết – Dầu Giây.',
            specialties: [
              'Sữa bò tươi thanh trùng Long Thành nguyên chất',
              'Bánh sữa bò non & Yaourt phô mai dẻo',
              'Bánh bao sữa nhân thịt trứng muối nóng',
              'Bò một nắng muối kiến vàng Tây Nguyên'
            ],
            bestSellers: [
              { name: 'Lốc 6 chai Sữa bò tươi Long Thành 500ml', price: 110000, sold: '1.200+ lượt/ngày' },
              { name: 'Hộp Bánh sữa bò non hạt điều (400g)', price: 65000, sold: '850+ hộp/ngày' },
              { name: 'Combo 4 hũ Yaourt phô mai tươi', price: 52000, sold: '920+ phần/ngày' }
            ]
          },
          {
            id: 'stop-phanthiet',
            name: 'Trạm dừng chân Cao tốc Phan Thiết – Dầu Giây',
            shortName: 'Trạm Phan Thiết',
            lat: 10.9804,
            lng: 108.1120,
            stopTime: '09:45 – 10:15',
            durationMinutes: 30,
            kmFromStart: 185,
            image: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=700',
            history: 'Trạm nghỉ hiện đại nằm tại cửa ngõ Bình Thuận dọc tuyến cao tốc Bắc – Nam phía Đông, quy tụ khu ẩm thực địa phương và gian hàng đặc sản biển Phan Thiết – Mũi Né.',
            specialties: [
              'Nước mắm nhĩ cá cơm Phan Thiết truyền thống',
              'Thanh long ruột đỏ Bình Thuận sấy dẻo',
              'Mực một nắng rim me & Bánh rế giòn'
            ],
            bestSellers: [
              { name: 'Nước mắm nhĩ Phan Thiết chai thủy tinh 500ml', price: 95000, sold: '480+ chai/ngày' },
              { name: 'Thanh long sấy dẻo không đường (300g)', price: 75000, sold: '620+ túi/ngày' },
              { name: 'Bánh rế khoai lang giòn (túi 10 cái)', price: 40000, sold: '710+ túi/ngày' }
            ]
          },
          {
            id: 'stop-camranh',
            name: 'Trạm dừng chân Cam Ranh – Vịnh Ngọc',
            shortName: 'Trạm Cam Ranh',
            lat: 11.9214,
            lng: 109.1591,
            stopTime: '12:00 – 12:20',
            durationMinutes: 20,
            kmFromStart: 365,
            image: 'https://images.unsplash.com/photo-1559128010-7c1ad6e1b6a5?w=700',
            history: 'Điểm nghỉ chân ven vịnh Cam Ranh trước khi xe tiến vào trung tâm thành phố Nha Trang, nổi tiếng với vườn xoài Cam Lâm và các sản vật Khánh Hòa chính gốc.',
            specialties: [
              'Bánh xoài Cam Lâm dẻo thơm tự nhiên',
              'Nước yến sào Khánh Hòa chưng đường phèn',
              'Nem chua Ninh Hòa gói lá chùm ruột'
            ],
            bestSellers: [
              { name: 'Hộp 10 bánh xoài Cam Lâm đặc biệt', price: 70000, sold: '540+ hộp/ngày' },
              { name: 'Lốc 6 hũ Yến sào Khánh Hòa 70ml', price: 245000, sold: '310+ lốc/ngày' },
              { name: 'Xâu 20 chiếc Nem Ninh Hòa truyền thống', price: 85000, sold: '430+ xâu/ngày' }
            ]
          }
        ]
      }
    }
  ];

  const defaultRouteMaps = {
    'tour-phuquoc-3n2d': {
      origin: { name: 'Bến xe & Sân bay Tân Sơn Nhất (TP.HCM)', lat: 10.8188, lng: 106.6519 },
      destination: { name: 'Trung tâm Dương Đông · Phú Quốc', lat: 10.2170, lng: 103.9600 },
      distanceKm: 390,
      estimatedDuration: '5 giờ 30 phút (Bay + Xe đưa đón)',
      polyline: [[10.8188, 106.6519], [10.3765, 104.4875], [10.2170, 103.9600]],
      stops: [
        {
          id: 'stop-hamninh',
          name: 'Trạm dừng chân Làng Chài Hàm Ninh',
          shortName: 'Làng Chài Hàm Ninh',
          lat: 10.1844,
          lng: 104.0458,
          stopTime: '10:30 – 11:00',
          durationMinutes: 30,
          kmFromStart: 365,
          history: 'Ngôi làng chài cổ nằm dưới chân núi Hàm Ninh phía Đông đảo Phú Quốc, điểm trung chuyển hải sản tươi sống và ngọc trai nổi tiếng từ thế kỷ XX.',
          specialties: ['Ghẹ Hàm Ninh hấp bia', 'Rượu sim rừng Bảy Gáo', 'Nước mắm Phú Quốc 40 độ đạm'],
          bestSellers: [
            { name: 'Rượu sim rừng Phú Quốc chai 750ml', price: 180000, sold: '320+ chai/ngày' },
            { name: 'Tiêu sọ đỏ Phú Quốc hũ 250g', price: 95000, sold: '410+ hũ/ngày' }
          ]
        }
      ]
    },
    'tour-dalat-sanmay': {
      origin: { name: 'Nhà văn hóa Thanh Niên Q1 (TP.HCM)', lat: 10.7825, lng: 106.6975 },
      destination: { name: 'Bến xe Liên tỉnh Đà Lạt', lat: 11.9255, lng: 108.4449 },
      distanceKm: 308,
      estimatedDuration: '6 giờ 30 phút',
      polyline: [[10.7825, 106.6975], [10.7850, 107.0150], [11.5470, 107.8077], [11.9255, 108.4449]],
      stops: [
        {
          id: 'stop-dl-longthanh',
          name: 'Trạm dừng chân Bò Sữa Long Thành',
          shortName: 'Trạm Bò Long Thành',
          lat: 10.7850,
          lng: 107.0150,
          stopTime: '07:00 – 07:20',
          durationMinutes: 20,
          kmFromStart: 38,
          history: 'Trạm dừng chân đầu tuyến TP.HCM – Đà Lạt gắn liền với vùng sữa bò Long Thành trứ danh từ thập niên 1990.',
          specialties: ['Sữa bò tươi thanh trùng', 'Yaourt phô mai', 'Bánh sữa bò non'],
          bestSellers: [
            { name: 'Lốc 6 chai Sữa bò tươi Long Thành', price: 110000, sold: '1.200+ lượt/ngày' },
            { name: 'Combo 4 hũ Yaourt phô mai', price: 52000, sold: '900+ phần/ngày' }
          ]
        },
        {
          id: 'stop-baoloc',
          name: 'Trạm dừng chân Tâm Châu – Bảo Lộc',
          shortName: 'Trạm Tâm Châu Bảo Lộc',
          lat: 11.5470,
          lng: 107.8077,
          stopTime: '09:30 – 10:00',
          durationMinutes: 30,
          kmFromStart: 195,
          history: 'Tọa lạc tại thủ phủ trà B’Lao (Lâm Đồng) từ năm 1996, là điểm nghỉ chân đặc trưng giữa hành trình vượt đèo Bảo Lộc lên cao nguyên.',
          specialties: ['Trà Ô Long Tâm Châu', 'Cà phê Arabica Cầu Đất', 'Mứt dâu tằm Đà Lạt'],
          bestSellers: [
            { name: 'Trà Ô Long hộp 200g', price: 145000, sold: '500+ hộp/ngày' },
            { name: 'Cà phê rang xay Bảo Lộc 500g', price: 135000, sold: '430+ gói/ngày' }
          ]
        }
      ]
    }
  };

  db.data.tours.forEach(t => {
    if (!t.routeMap) {
      t.routeMap = defaultRouteMaps[t.id] || {
        origin: { name: `Bến xe trung tâm ${t.departureCity || 'TP.HCM'}`, lat: 10.8794, lng: 106.8143 },
        destination: { name: `Trung tâm ${t.destination}`, lat: 11.9404, lng: 108.4583 },
        distanceKm: 320,
        estimatedDuration: '6 giờ 00 phút',
        polyline: [[10.8794, 106.8143], [11.3500, 107.6000], [11.9404, 108.4583]],
        stops: [
          {
            id: `stop-${t.code.toLowerCase()}`,
            name: `Trạm dừng chân Mây · Tuyến ${t.destination}`,
            shortName: `Trạm ${t.destination}`,
            lat: 11.3500,
            lng: 107.6000,
            stopTime: '09:30 – 09:50',
            durationMinutes: 20,
            kmFromStart: 160,
            history: `Trạm dừng chân đạt chuẩn du lịch trên tuyến đường đến ${t.destination}, phục vụ nghỉ ngơi, ăn nhẹ và đặc sản vùng miền chính gốc.`,
            specialties: [`Đặc sản địa phương ${t.destination}`, 'Cà phê pha máy & nước ép tươi'],
            bestSellers: [
              { name: `Hộp quà đặc sản ${t.destination}`, price: 120000, sold: '350+ hộp/ngày' }
            ]
          }
        ]
      };
    }
  });
  ensureRouteTrafficMetadata(db.data.tours);

  // 4. Lịch Khởi Hành (Departures)
  db.data.departures = [
    {
      id: 'dep-pq-1812',
      code: 'PQ1812',
      tourId: 'tour-phuquoc-3n2d',
      departureDate: '2026-12-18T08:30:00Z',
      returnDate: '2026-12-20T17:00:00Z',
      departureTime: '08:30',
      estimatedArrivalTime: '14:00 (18/12)',
      vehicleName: 'Xe Limousine & Cano 3 đảo Mây',
      vehicleCode: 'MAY-PQ-08 · 68B-018.12',
      stationName: 'Sân bay Phú Quốc · Cổng đến A1',
      dropoffStation: 'Bãi Trường Resort Phú Quốc',
      adultPrice: 4290000,
      childPrice: 3000000,
      maxSeats: 16,
      minSeats: 8,
      bookingDeadline: '2026-12-11T23:59:59Z',
      pickupPoint: 'Sân bay Phú Quốc · 08:30',
      status: 'OPEN'
    },
    {
      id: 'dep-pq-2512',
      code: 'PQ2512',
      tourId: 'tour-phuquoc-3n2d',
      departureDate: '2026-12-25T08:30:00Z',
      returnDate: '2026-12-27T17:00:00Z',
      departureTime: '08:30',
      estimatedArrivalTime: '14:00 (25/12)',
      vehicleName: 'Xe Limousine & Cano 3 đảo Mây',
      vehicleCode: 'MAY-PQ-09 · 68B-025.12',
      stationName: 'Sân bay Phú Quốc · Cổng đến A1',
      dropoffStation: 'Bãi Trường Resort Phú Quốc',
      adultPrice: 4290000,
      childPrice: 3000000,
      maxSeats: 18,
      minSeats: 8,
      bookingDeadline: '2026-12-18T23:59:59Z',
      pickupPoint: 'Sân bay Phú Quốc · 08:30',
      status: 'OPEN'
    },
    {
      id: 'dep-pq2-2012',
      code: 'PQ2012',
      tourId: 'tour-phuquoc-daongoc',
      departureDate: '2026-12-20T08:00:00Z',
      returnDate: '2026-12-22T17:00:00Z',
      departureTime: '08:00',
      estimatedArrivalTime: '13:30 (20/12)',
      vehicleName: 'Xe Limousine 16 chỗ Mây',
      vehicleCode: 'MAY-PQ-12 · 68B-020.12',
      stationName: 'Sân bay Phú Quốc · Cổng đến A2',
      dropoffStation: 'Ga Cáp Treo An Thới',
      adultPrice: 4690000,
      childPrice: 3280000,
      maxSeats: 16,
      minSeats: 6,
      bookingDeadline: '2026-12-13T23:59:59Z',
      pickupPoint: 'Sân bay Phú Quốc · 08:00',
      status: 'OPEN'
    },
    {
      id: 'dep-dl-1812',
      code: 'DL1812',
      tourId: 'tour-dalat-sanmay',
      departureDate: '2026-12-18T06:00:00Z',
      returnDate: '2026-12-20T18:00:00Z',
      departureTime: '06:00',
      estimatedArrivalTime: '12:30 (18/12)',
      vehicleName: 'Limousine Giường Phòng Mây Đà Lạt',
      vehicleCode: 'MAY-DL-05 · 51B-245.18',
      stationName: 'Nhà văn hóa Thanh Niên Q1 · Cổng Phạm Ngọc Thạch',
      dropoffStation: 'Bến xe Liên tỉnh Đà Lạt',
      adultPrice: 3490000,
      childPrice: 2440000,
      maxSeats: 16,
      minSeats: 6,
      bookingDeadline: '2026-12-11T23:59:59Z',
      pickupPoint: 'Nhà văn hóa Thanh Niên Q1 · 06:00',
      status: 'OPEN'
    },
    {
      id: 'dep-dl-2512',
      code: 'DL2512',
      tourId: 'tour-dalat-sanmay',
      departureDate: '2026-12-25T06:00:00Z',
      returnDate: '2026-12-27T18:00:00Z',
      departureTime: '06:00',
      estimatedArrivalTime: '12:30 (25/12)',
      vehicleName: 'Limousine Giường Phòng Mây Đà Lạt',
      vehicleCode: 'MAY-DL-07 · 51B-245.25',
      stationName: 'Nhà văn hóa Thanh Niên Q1 · Cổng Phạm Ngọc Thạch',
      dropoffStation: 'Bến xe Liên tỉnh Đà Lạt',
      adultPrice: 3490000,
      childPrice: 2440000,
      maxSeats: 20,
      minSeats: 8,
      bookingDeadline: '2026-12-18T23:59:59Z',
      pickupPoint: 'Nhà văn hóa Thanh Niên Q1 · 06:00',
      status: 'OPEN'
    },
    {
      id: 'dep-dl2-1912',
      code: 'DL1912',
      tourId: 'tour-dalat-caudat',
      departureDate: '2026-12-19T06:00:00Z',
      returnDate: '2026-12-21T18:00:00Z',
      departureTime: '06:00',
      estimatedArrivalTime: '12:30 (19/12)',
      vehicleName: 'Xe Limousine VIP 14 chỗ',
      vehicleCode: 'MAY-DL-09 · 51B-192.14',
      stationName: 'Bến xe Miền Đông Mới · Cổng A3',
      dropoffStation: 'Khu vực Hồ Xuân Hương Đà Lạt',
      adultPrice: 3890000,
      childPrice: 2720000,
      maxSeats: 14,
      minSeats: 6,
      bookingDeadline: '2026-12-12T23:59:59Z',
      pickupPoint: 'Bến xe Miền Đông Mới · 06:00',
      status: 'OPEN'
    },
    {
      id: 'dep-ha-1912',
      code: 'HA1912',
      tourId: 'tour-danang-hoian',
      departureDate: '2026-12-19T08:00:00Z',
      returnDate: '2026-12-21T17:00:00Z',
      departureTime: '08:00',
      estimatedArrivalTime: '12:00 (19/12)',
      vehicleName: 'Xe Du Lịch Universe 29 chỗ Mây',
      vehicleCode: 'MAY-HA-04 · 43B-019.12',
      stationName: 'Sân bay Đà Nẵng · Cổng Ga Quốc Nội',
      dropoffStation: 'Phố cổ Hội An · Bến xe Nguyễn Hoàng',
      adultPrice: 3990000,
      childPrice: 2790000,
      maxSeats: 20,
      minSeats: 8,
      bookingDeadline: '2026-12-12T23:59:59Z',
      pickupPoint: 'Sân bay Đà Nẵng · 08:30',
      status: 'OPEN'
    },
    {
      id: 'dep-hl-2012',
      code: 'HL2012',
      tourId: 'tour-halong-duthuyen',
      departureDate: '2026-12-20T08:00:00Z',
      returnDate: '2026-12-21T17:00:00Z',
      departureTime: '08:00',
      estimatedArrivalTime: '11:30 (20/12)',
      vehicleName: 'Xe Limousine Cao tốc Hà Nội – Hạ Long',
      vehicleCode: 'MAY-HL-03 · 29B-520.12',
      stationName: 'Nhà hát lớn Hà Nội · Bến đón đoàn',
      dropoffStation: 'Cảng tàu khách Quốc tế Tuần Châu',
      adultPrice: 3790000,
      childPrice: 2650000,
      maxSeats: 16,
      minSeats: 6,
      bookingDeadline: '2026-12-13T23:59:59Z',
      pickupPoint: 'Nhà hát lớn Hà Nội · 08:00',
      status: 'OPEN'
    },
    {
      id: 'dep-nb-2212',
      code: 'NB2212',
      tourId: 'tour-ninhbinh-disan',
      departureDate: '2026-12-22T07:30:00Z',
      returnDate: '2026-12-23T18:00:00Z',
      departureTime: '07:30',
      estimatedArrivalTime: '09:45 (22/12)',
      vehicleName: 'Xe Limousine 16 chỗ Mây Di Sản',
      vehicleCode: 'MAY-NB-02 · 29B-322.12',
      stationName: 'Nhà hát lớn Hà Nội · Điểm đón 01',
      dropoffStation: 'Bến thuyền Tràng An Ninh Bình',
      adultPrice: 2490000,
      childPrice: 1740000,
      maxSeats: 16,
      minSeats: 6,
      bookingDeadline: '2026-12-15T23:59:59Z',
      pickupPoint: 'Nhà hát lớn Hà Nội · 07:30',
      status: 'OPEN'
    },
    {
      id: 'dep-qn-2612',
      code: 'QN2612',
      tourId: 'tour-quynhon-biengoi',
      departureDate: '2026-12-26T08:00:00Z',
      returnDate: '2026-12-28T17:00:00Z',
      departureTime: '08:00',
      estimatedArrivalTime: '12:30 (26/12)',
      vehicleName: 'Xe Du Lịch Mây Xứ Nẫu',
      vehicleCode: 'MAY-QN-06 · 77B-026.12',
      stationName: 'Sân bay Phù Cát · Cổng chính',
      dropoffStation: 'Quảng trường Quy Nhơn',
      adultPrice: 3690000,
      childPrice: 2580000,
      maxSeats: 16,
      minSeats: 6,
      bookingDeadline: '2026-12-19T23:59:59Z',
      pickupPoint: 'Sân bay Phù Cát · 08:30',
      status: 'OPEN'
    },
    {
      id: 'dep-nt-2012',
      code: 'NT2012',
      tourId: 'tour-nhatrang-bienxanh',
      departureDate: '2026-12-20T06:30:00Z',
      returnDate: '2026-12-22T20:00:00Z',
      departureTime: '06:30',
      estimatedArrivalTime: '13:30 (20/12)',
      vehicleName: 'Limousine Giường Phòng Mây 22 chỗ',
      vehicleCode: 'MAY-NT-01 · 51B-368.88',
      stationName: 'Bến xe Miền Đông Mới · Cổng B2 (TP. Thủ Đức)',
      dropoffStation: 'Bến xe Phía Nam Nha Trang',
      adultPrice: 3590000,
      childPrice: 2510000,
      maxSeats: 22,
      minSeats: 6,
      bookingDeadline: '2026-12-13T23:59:59Z',
      pickupPoint: 'Bến xe Miền Đông Mới · Cổng B2 · 06:30',
      status: 'OPEN'
    }
  ];

  // 5. Phân công HDV mẫu (Page 24 & 30)
  db.data.guideAssignments = [
    { id: 'assign-01', guideId: 'guide-01', departureId: 'dep-pq-1812', assignedAt: new Date().toISOString() },
    { id: 'assign-02', guideId: 'guide-01', departureId: 'dep-pq-2512', assignedAt: new Date().toISOString() },
    { id: 'assign-03', guideId: 'guide-02', departureId: 'dep-dl-1812', assignedAt: new Date().toISOString() },
    { id: 'assign-04', guideId: 'guide-03', departureId: 'dep-hl-2012', assignedAt: new Date().toISOString() },
    { id: 'assign-05', guideId: 'guide-04', departureId: 'dep-nt-2012', assignedAt: new Date().toISOString() }
  ];

  // 6. Bookings mẫu (khớp số chỗ và thông tin khách Figma)
  db.data.bookings = [
    {
      id: 'bk-my261201',
      bookingCode: 'MY261201',
      userId: 'usr-customer-01',
      departureId: 'dep-pq-1812',
      adultsCount: 2,
      childrenCount: 0,
      seatNumbers: ['A01', 'A02'],
      totalAmount: 8580000,
      depositAmount: 2574000,
      remainingAmount: 6006000,
      status: 'DEPOSITED',
      holdExpiresAt: new Date(Date.now() - 3600000).toISOString(),
      contactName: 'Nguyễn Minh Anh',
      contactPhone: '090 123 4567',
      contactEmail: 'minhanh@email.com',
      notes: '1 khách ăn chay',
      checkedIn: true,
      createdAt: new Date().toISOString()
    },
    {
      id: 'bk-my261180',
      bookingCode: 'MY261180',
      userId: null,
      departureId: 'dep-pq-1812',
      adultsCount: 4,
      childrenCount: 0,
      totalAmount: 17160000,
      depositAmount: 5148000,
      remainingAmount: 12012000,
      status: 'PAID_FULL',
      holdExpiresAt: new Date(Date.now() - 3600000).toISOString(),
      contactName: 'Lê Thị Hồng',
      contactPhone: '098 765 4321',
      contactEmail: 'hongle@email.com',
      notes: 'Phòng gần nhau',
      checkedIn: true,
      createdAt: new Date().toISOString()
    },
    {
      id: 'bk-my261189',
      bookingCode: 'MY261189',
      userId: null,
      departureId: 'dep-pq-1812',
      adultsCount: 2,
      childrenCount: 0,
      seatNumbers: ['A03', 'A04'],
      totalAmount: 8580000,
      depositAmount: 2574000,
      remainingAmount: 6006000,
      status: 'DEPOSITED',
      holdExpiresAt: new Date(Date.now() - 3600000).toISOString(),
      contactName: 'Vũ Thanh Trúc',
      contactPhone: '096 234 5678',
      contactEmail: 'trucvu@email.com',
      notes: '',
      checkedIn: false,
      createdAt: new Date().toISOString()
    },
    {
      id: 'bk-my261202',
      bookingCode: 'MY261202',
      userId: null,
      departureId: 'dep-dl-1812',
      adultsCount: 4,
      childrenCount: 0,
      seatNumbers: ['A01', 'A02', 'A03', 'A04'],
      totalAmount: 13960000,
      depositAmount: 4188000,
      remainingAmount: 9772000,
      status: 'DEPOSITED',
      holdExpiresAt: new Date(Date.now() - 3600000).toISOString(),
      contactName: 'Quốc Huy',
      contactPhone: '091 345 6789',
      contactEmail: 'quochuy@email.com',
      notes: '',
      checkedIn: false,
      createdAt: new Date().toISOString()
    },
    {
      id: 'bk-my261203',
      bookingCode: 'MY261203',
      userId: null,
      departureId: 'dep-ha-1912',
      adultsCount: 2,
      childrenCount: 0,
      seatNumbers: ['A03', 'A04'],
      totalAmount: 7980000,
      depositAmount: 2394000,
      remainingAmount: 5586000,
      status: 'DEPOSITED',
      holdExpiresAt: new Date(Date.now() - 3600000).toISOString(),
      contactName: 'Thu Trang',
      contactPhone: '093 456 7890',
      contactEmail: 'thutrang@email.com',
      notes: '',
      checkedIn: false,
      createdAt: new Date().toISOString()
    },
    {
      id: 'bk-my261204',
      bookingCode: 'MY261204',
      userId: null,
      departureId: 'dep-hl-2012',
      adultsCount: 3,
      childrenCount: 0,
      seatNumbers: ['A01', 'A02', 'A03'],
      totalAmount: 11370000,
      depositAmount: 3411000,
      remainingAmount: 7959000,
      status: 'PAID_FULL',
      holdExpiresAt: new Date(Date.now() - 3600000).toISOString(),
      contactName: 'Hoàng Long',
      contactPhone: '097 112 2334',
      contactEmail: 'hoanglong@email.com',
      notes: '',
      checkedIn: false,
      createdAt: new Date().toISOString()
    },
    {
      id: 'bk-my261150',
      bookingCode: 'MY261150',
      userId: 'usr-customer-01',
      departureId: 'dep-nb-2212',
      adultsCount: 2,
      childrenCount: 0,
      seatNumbers: ['A01', 'A02'],
      totalAmount: 4980000,
      depositAmount: 1494000,
      remainingAmount: 3486000,
      status: 'PAID_FULL',
      holdExpiresAt: new Date(Date.now() - 86400000).toISOString(),
      contactName: 'Nguyễn Minh Anh',
      contactPhone: '090 123 4567',
      contactEmail: 'minhanh@email.com',
      notes: 'Đón tại Nhà hát lớn Hà Nội',
      checkedIn: false,
      createdAt: new Date(Date.now() - 86400000 * 3).toISOString()
    },
    {
      id: 'bk-my261120',
      bookingCode: 'MY261120',
      userId: 'usr-customer-01',
      departureId: 'dep-ha-1912',
      adultsCount: 2,
      childrenCount: 0,
      seatNumbers: ['B03', 'B04'],
      totalAmount: 7980000,
      depositAmount: 2394000,
      remainingAmount: 5586000,
      status: 'CANCELLED',
      holdExpiresAt: new Date(Date.now() - 86400000 * 5).toISOString(),
      contactName: 'Nguyễn Minh Anh',
      contactPhone: '090 123 4567',
      contactEmail: 'minhanh@email.com',
      notes: 'Đổi kế hoạch công tác',
      checkedIn: false,
      createdAt: new Date(Date.now() - 86400000 * 6).toISOString()
    },
    {
      id: 'bk-my261209',
      bookingCode: 'MY261209',
      userId: 'usr-customer-01',
      departureId: 'dep-nt-2012',
      adultsCount: 2,
      childrenCount: 0,
      seatNumbers: ['A03', 'A04'],
      totalAmount: 7180000,
      depositAmount: 2154000,
      remainingAmount: 5026000,
      status: 'DEPOSITED',
      holdExpiresAt: new Date(Date.now() - 1800000).toISOString(),
      contactName: 'Nguyễn Minh Anh',
      contactPhone: '090 123 4567',
      contactEmail: 'minhanh@email.com',
      notes: '2 ghế tầng dưới gần cửa sổ',
      checkedIn: false,
      createdAt: new Date(Date.now() - 1200000).toISOString()
    }
  ];

  // 7. Thanh toán mẫu
  db.data.payments = [
    { id: 'pay-01', bookingId: 'bk-my261201', transactionId: 'TXN-MY261201', paymentType: 'DEPOSIT', gateway: 'VNPAY', amount: 2574000, status: 'SUCCESS', createdAt: new Date().toISOString() },
    { id: 'pay-02', bookingId: 'bk-my261180', transactionId: 'TXN-MY261180', paymentType: 'FULL', gateway: 'PAYOS', amount: 17160000, status: 'SUCCESS', createdAt: new Date().toISOString() },
    { id: 'pay-03', bookingId: 'bk-my261189', transactionId: 'TXN-MY261189', paymentType: 'DEPOSIT', gateway: 'MOMO', amount: 2574000, status: 'SUCCESS', createdAt: new Date().toISOString() },
    { id: 'pay-04', bookingId: 'bk-my261202', transactionId: 'TXN-MY261202', paymentType: 'DEPOSIT', gateway: 'VNPAY', amount: 4188000, status: 'SUCCESS', createdAt: new Date().toISOString() },
    { id: 'pay-05', bookingId: 'bk-my261203', transactionId: 'TXN-MY261203', paymentType: 'DEPOSIT', gateway: 'PAYOS', amount: 2394000, status: 'SUCCESS', createdAt: new Date().toISOString() },
    { id: 'pay-06', bookingId: 'bk-my261204', transactionId: 'TXN-MY261204', paymentType: 'FULL', gateway: 'PAYOS', amount: 11370000, status: 'SUCCESS', createdAt: new Date().toISOString() },
    { id: 'pay-07', bookingId: 'bk-my261150', transactionId: 'TXN-MY261150', paymentType: 'FULL', gateway: 'PAYOS', amount: 4980000, status: 'SUCCESS', createdAt: new Date(Date.now() - 86400000 * 3).toISOString() },
    { id: 'pay-08', bookingId: 'bk-my261209', transactionId: 'TXN-MY261209', paymentType: 'DEPOSIT', gateway: 'PAYOS', amount: 2154000, status: 'SUCCESS', createdAt: new Date(Date.now() - 1200000).toISOString() }
  ];

  // 7b. Thông báo đặt vé mẫu (hiển thị tại Đơn của tôi)
  db.data.notifications = [
    {
      id: 'notif-01',
      userId: 'usr-customer-01',
      userEmail: 'minhanh@email.com',
      bookingId: 'bk-my261209',
      bookingCode: 'MY261209',
      type: 'BOOKING_DEPOSITED',
      title: 'Đặt vé tour xe thành công · MY261209',
      message: 'TP.HCM – Nha Trang · Limousine Giường Phòng Mây 22 chỗ (MAY-NT-01 · 51B-368.88) · Ghế A03, A04 · Xuất phát 06:30 tại Bến xe Miền Đông Mới · Cổng B2.',
      read: false,
      createdAt: new Date(Date.now() - 1200000).toISOString()
    },
    {
      id: 'notif-02',
      userId: 'usr-customer-01',
      userEmail: 'minhanh@email.com',
      bookingId: 'bk-my261201',
      bookingCode: 'MY261201',
      type: 'BOOKING_DEPOSITED',
      title: 'Xác nhận vé tour Phú Quốc · MY261201',
      message: 'Phú Quốc · Chạm biển xanh · Ghế A01, A02 · Xuất phát 08:30 tại Sân bay Phú Quốc.',
      read: true,
      createdAt: new Date(Date.now() - 3600000).toISOString()
    }
  ];

  // 8. Yêu cầu Tour thiết kế riêng (Page 27)
  db.data.customTourRequests = [
    {
      id: 'ct-026',
      requestCode: 'YC026',
      destination: 'Hạ Long – Ninh Bình',
      estimatedDate: '18/12/2026',
      durationDays: 3,
      guestsCount: '10 khách',
      budget: '3 – 5 triệu',
      styles: ['Nghỉ dưỡng', 'Gia đình'],
      requirements: 'Gia đình có trẻ nhỏ, ưu tiên lịch trình nhẹ',
      contactName: 'Minh Anh',
      contactPhone: '090 123 4567',
      quotedPrice: null,
      status: 'Mới nhận',
      createdAt: new Date().toISOString()
    },
    {
      id: 'ct-025',
      requestCode: 'YC025',
      destination: 'Phú Quốc nghỉ dưỡng',
      estimatedDate: '21/12/2026',
      durationDays: 4,
      guestsCount: '12 khách',
      budget: '5 – 7 triệu',
      styles: ['Nghỉ dưỡng'],
      requirements: 'Resort có bãi biển riêng, xe đón tiễn sân bay',
      contactName: 'Hồng Ngọc',
      contactPhone: '091 222 3344',
      quotedPrice: null,
      status: 'Mới nhận',
      createdAt: new Date(Date.now() - 86400000).toISOString()
    },
    {
      id: 'ct-024',
      requestCode: 'YC024',
      destination: 'Đà Lạt team building',
      estimatedDate: '26/12/2026',
      durationDays: 3,
      guestsCount: '40 khách',
      budget: '3 – 4 triệu',
      styles: ['Khám phá'],
      requirements: 'Cần MC tổ chức trò chơi bãi cỏ và Gala Dinner',
      contactName: 'Công ty An Việt',
      contactPhone: '098 999 8877',
      quotedPrice: 3650000,
      status: 'Đã gửi báo giá',
      createdAt: new Date(Date.now() - 172800000).toISOString()
    }
  ];

  // 9. Blog trải nghiệm (Pages 17, 18, 28)
  db.data.blogPosts = [
    {
      id: 'blog-hoian',
      title: 'Hội An: Chậm một nhịp, thương thêm một chút',
      slug: 'hoi-an-cham-mot-nhip',
      category: 'Điểm đến',
      readTime: '6 phút đọc',
      summary: 'Những con ngõ vàng, chiếc đèn lồng và một buổi chiều bên dòng Hoài.',
      coverImage: 'https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?w=900',
      authorName: 'Ban biên tập Mây',
      tourId: 'tour-danang-hoian',
      status: 'Xuất bản',
      tip: 'Mang giày thoải mái và một chai nước nhỏ. Buổi tối cuối tuần thường đông, hãy đến sớm để tận hưởng phố cổ yên tĩnh hơn.',
      content: [
        {
          heading: '',
          body: 'Chiều xuống bên sông Hoài, Hội An khoác lên mình một màu vàng dịu dàng. Không cần đi vội, chỉ cần để đôi chân dẫn lối qua những con ngõ nhỏ và những mái nhà rêu phong.'
        },
        {
          heading: 'Một buổi chiều thật chậm',
          body: 'Bắt đầu từ chùa Cầu, ghé một quán cà phê trong phố cổ rồi thong thả ra bờ sông. Từ 16 giờ, ánh nắng mềm hơn và phố cũng bắt đầu lên đèn.'
        },
        {
          heading: 'Ăn gì giữa lòng phố cổ?',
          body: 'Một phần cao lầu, bánh mì nóng giòn hay chén chè bắp bên đường đều đáng thử. Hỏi giá trước và ưu tiên hàng quán niêm yết rõ ràng để chuyến đi thêm trọn vẹn.'
        }
      ],
      publishedAt: '2026-11-26T09:00:00Z'
    },
    {
      id: 'blog-phuquoc',
      title: '5 bãi biển nên ghé ở Phú Quốc',
      slug: '5-bai-bien-nen-ghe-phu-quoc',
      category: 'Kinh nghiệm',
      readTime: '4 phút đọc',
      summary: 'Từ Bãi Sao cát trắng mịn đến Bãi Khem yên ả, danh sách những điểm dừng chân tuyệt nhất đảo ngọc.',
      coverImage: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=900',
      authorName: 'Ban biên tập Mây',
      tourId: 'tour-phuquoc-3n2d',
      status: 'Xuất bản',
      tip: 'Mùa đẹp nhất ở Phú Quốc là từ tháng 11 đến tháng 4 năm sau, biển êm và nước trong xanh.',
      content: [
        {
          heading: 'Bãi Sao & Bãi Khem',
          body: 'Nằm ở phía Nam đảo, Bãi Sao và Bãi Khem nổi tiếng với bờ cát trắng mịn như kem và làn nước xanh ngọc bích dịu êm.'
        }
      ],
      publishedAt: '2026-11-25T09:00:00Z'
    },
    {
      id: 'blog-dalat',
      title: 'Săn mây Đà Lạt: đi lúc nào?',
      slug: 'san-may-da-lat-di-luc-nao',
      category: 'Lịch trình',
      readTime: '5 phút đọc',
      summary: 'Khung giờ vàng từ 5:00 – 6:30 sáng tại đồi chè Cầu Đất và những lưu ý giữ ấm khi đi cao nguyên.',
      coverImage: 'https://images.unsplash.com/photo-1544644181-1484b3fdfc62?w=900',
      authorName: 'Lê Thu Hà',
      tourId: 'tour-dalat-sanmay',
      status: 'Xuất bản',
      tip: 'Chuẩn bị áo khoác gió và khăn choàng vì nhiệt độ sáng sớm trên đồi chè thường từ 12–15°C.',
      content: [
        {
          heading: 'Khung giờ săn mây lý tưởng',
          body: 'Hãy xuất phát từ trung tâm Đà Lạt lúc 4:30 sáng để kịp có mặt tại thảm gỗ Cầu Đất trước khi mặt trời ló dạng lúc 5:45.'
        }
      ],
      publishedAt: '2026-11-24T09:00:00Z'
    },
    {
      id: 'blog-amthuc',
      title: 'Ăn gì ở chợ đêm Phú Quốc?',
      slug: 'an-gi-o-cho-dem-phu-quoc',
      category: 'Ẩm thực',
      readTime: '4 phút đọc',
      summary: 'Gợi ý những món hải sản nướng, kem cuộn và bánh khéo đáng thử nhất khi dạo chợ đêm.',
      coverImage: 'https://images.unsplash.com/photo-1559128010-7c1ad6e1b6a5?w=900',
      authorName: 'Trần Hải Nam',
      tourId: 'tour-phuquoc-daongoc',
      status: 'Chờ duyệt',
      tip: 'Luôn hỏi giá theo ký và cân trực tiếp trước khi chế biến.',
      content: [
        {
          heading: 'Ẩm thực đường phố đảo ngọc',
          body: 'Nhím biển nướng mỡ hành, gỏi cá trích và kẹo chỉ là những món không thể bỏ lỡ.'
        }
      ],
      publishedAt: '2026-11-29T09:00:00Z'
    }
  ];

  // 10. Chính sách hoàn tiền (BR-03)
  db.data.refundPolicies = [
    { id: 'rp-gt15', minDaysBeforeDeparture: 16, maxDaysBeforeDeparture: 999, refundPercentage: 100, description: 'Hủy trước trên 15 ngày: Hoàn 100% trừ phí cổng' },
    { id: 'rp-8to15', minDaysBeforeDeparture: 8, maxDaysBeforeDeparture: 15, refundPercentage: 70, description: 'Hủy từ 8 đến 15 ngày trước ngày đi: Hoàn 70%' },
    { id: 'rp-3to7', minDaysBeforeDeparture: 3, maxDaysBeforeDeparture: 7, refundPercentage: 30, description: 'Hủy từ 3 đến 7 ngày trước ngày đi: Hoàn 30%' },
    { id: 'rp-lt3', minDaysBeforeDeparture: 0, maxDaysBeforeDeparture: 2, refundPercentage: 0, description: 'Hủy dưới 3 ngày hoặc không đến: Không hoàn lại tiền' }
  ];

  db.save();
  console.log('[SEED] Hoàn tất nạp dữ liệu mẫu Mây Travel!');
}

function ensureRouteTrafficMetadata(tours = []) {
  for (const t of tours) {
    if (!t.routeMap) continue;
    t.routeMap.isFixedRoute = true;
    const pts = t.routeMap.polyline || [];
    if (!Array.isArray(t.routeMap.trafficSegments) || t.routeMap.trafficSegments.length === 0) {
      if (pts.length >= 3) {
        const mid = Math.max(1, Math.floor(pts.length / 2));
        t.routeMap.trafficSegments = [
          {
            id: `seg-${t.id}-1`,
            name: `Chặng xuất phát · ${t.routeMap.origin?.name || 'Điểm đi'}`,
            status: 'MODERATE',
            label: 'Có thể kẹt xe',
            speedKmh: 45,
            delayMinutes: 5,
            coords: pts.slice(0, mid + 1)
          },
          {
            id: `seg-${t.id}-2`,
            name: `Chặng chính tuyến cao tốc`,
            status: 'CLEAR',
            label: 'Không kẹt xe',
            speedKmh: 85,
            delayMinutes: 0,
            coords: pts.slice(mid)
          }
        ];
      } else if (pts.length === 2) {
        const p0 = pts[0];
        const p1 = pts[1];
        const m1 = [Number(((p0[0] * 2 + p1[0]) / 3).toFixed(4)), Number(((p0[1] * 2 + p1[1]) / 3).toFixed(4))];
        const m2 = [Number(((p0[0] + p1[0] * 2) / 3).toFixed(4)), Number(((p0[1] + p1[1] * 2) / 3).toFixed(4))];
        t.routeMap.polyline = [p0, m1, m2, p1];
        t.routeMap.trafficSegments = [
          { id: `seg-${t.id}-1`, name: 'Chặng xuất phát đô thị', status: 'JAM', label: 'Kẹt xe', speedKmh: 28, delayMinutes: 10, coords: [p0, m1] },
          { id: `seg-${t.id}-2`, name: 'Chặng cao tốc / quốc lộ', status: 'CLEAR', label: 'Không kẹt xe', speedKmh: 85, delayMinutes: 0, coords: [m1, m2] },
          { id: `seg-${t.id}-3`, name: `Chặng vào ${t.destination}`, status: 'MODERATE', label: 'Có thể kẹt xe', speedKmh: 45, delayMinutes: 5, coords: [m2, p1] }
        ];
      }
    }
  }
}

if (require.main === module) {
  runSeed();
}

module.exports = { runSeed, ensureRouteTrafficMetadata };

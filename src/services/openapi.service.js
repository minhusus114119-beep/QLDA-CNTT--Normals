/**
 * Đặc tả Tài liệu REST API chuẩn OpenAPI 3.0.3 & Giao diện Swagger UI (Component API - Cường)
 * Truy cập JSON: GET /api/openapi.json
 * Truy cập Giao diện Tài liệu API trực quan: GET /api/docs
 */

function getOpenApiSpec(baseUrl = 'http://localhost:3000') {
  return {
    openapi: '3.0.3',
    info: {
      title: 'Mây Travel — REST API & Mây AI (RAG + LLM Tool Calling)',
      version: '1.2.0',
      description:
        'Tài liệu REST API chính thức của dự án Website bán tour du lịch trong nước có lịch khởi hành tích hợp Chatbot AI (Nhóm NORMALS). Bảo mật bằng JWT HS256 (RFC 7519), RBAC 5 vai trò và đồng bộ Supabase PostgreSQL 11 bảng.',
      contact: {
        name: 'Team NORMALS — Tech Lead: Nguyễn Đức Cường',
        email: 'admin@maytravel.vn'
      }
    },
    servers: [{ url: baseUrl, description: 'Mây Travel Application Server' }],
    tags: [
      { name: 'System & Health', description: 'Kiểm tra trạng thái máy chủ, kết nối Supabase & AI Engine' },
      { name: 'Auth & Users', description: 'Xác thực JWT HS256, hồ sơ cá nhân & quản trị phân quyền RBAC' },
      { name: 'Tours & Departures', description: 'Danh mục tour nội địa, bộ lọc đa tiêu chí & lịch khởi hành' },
      { name: 'Bookings & Seats', description: 'Giữ chỗ 15 phút chống Overbooking, chọn sơ đồ ghế & thông báo' },
      { name: 'Payments', description: 'Tạo checkout đặt cọc 30% / quyết toán 70% & Webhook HMAC Idempotent' },
      { name: 'Chatbot AI & RAG', description: 'Trợ lý Mây AI (LLM Function Calling + Vector/TF-IDF RAG + Quản trị AI)' },
      { name: 'Operations & Audit', description: 'Điều hành HDV, Báo cáo doanh thu, Tour riêng, Blog & Nhật ký truy vết' }
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'Nhập JWT token nhận được từ POST /api/auth/login'
        }
      }
    },
    paths: {
      '/api/health': {
        get: {
          tags: ['System & Health'],
          summary: 'Kiểm tra trạng thái hệ thống, kết nối Supabase PostgreSQL và kho tri thức RAG',
          responses: { '200': { description: 'Trạng thái hệ thống ổn định' } }
        }
      },
      '/api/auth/login': {
        post: {
          tags: ['Auth & Users'],
          summary: 'Đăng nhập theo cổng (customer / admin / guide) và nhận JWT HS256',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                example: { email: 'minhanh@email.com', password: 'customer123', expectedPortal: 'customer' }
              }
            }
          },
          responses: {
            '200': { description: 'Đăng nhập thành công, trả về JWT token & hồ sơ người dùng' },
            '401': { description: 'Sai email hoặc mật khẩu' },
            '403': { description: 'Tài khoản không thuộc cổng đăng nhập tương ứng (FORBIDDEN_PORTAL)' }
          }
        }
      },
      '/api/auth/register': {
        post: {
          tags: ['Auth & Users'],
          summary: 'Đăng ký tài khoản khách hàng mới (đồng bộ lên Supabase)',
          responses: { '201': { description: 'Tạo tài khoản thành công' } }
        }
      },
      '/api/auth/me': {
        get: {
          tags: ['Auth & Users'],
          security: [{ bearerAuth: [] }],
          summary: 'Lấy hồ sơ người dùng hiện tại',
          responses: { '200': { description: 'Thông tin người dùng' } }
        }
      },
      '/api/auth/profile': {
        patch: {
          tags: ['Auth & Users'],
          security: [{ bearerAuth: [] }],
          summary: 'Cập nhật hồ sơ cá nhân & ảnh đại diện (đồng bộ Supabase)',
          responses: { '200': { description: 'Đã cập nhật hồ sơ' } }
        }
      },
      '/api/users': {
        get: {
          tags: ['Auth & Users'],
          security: [{ bearerAuth: [] }],
          summary: 'Danh sách toàn bộ người dùng (Chỉ ADMIN)',
          responses: { '200': { description: 'Danh sách tài khoản' }, '403': { description: 'Không đủ quyền ADMIN' } }
        },
        post: {
          tags: ['Auth & Users'],
          security: [{ bearerAuth: [] }],
          summary: 'Tạo tài khoản nội bộ hoặc khách hàng (Chỉ ADMIN)',
          responses: { '201': { description: 'Đã tạo tài khoản' } }
        }
      },
      '/api/tours': {
        get: {
          tags: ['Tours & Departures'],
          summary: 'Tìm kiếm & lọc tour theo điểm đến, ngân sách, thời lượng, danh mục và chỗ trống',
          parameters: [
            { name: 'destination', in: 'query', schema: { type: 'string' } },
            { name: 'budget_max', in: 'query', schema: { type: 'integer' } },
            { name: 'duration_range', in: 'query', schema: { type: 'string', enum: ['1-2', '3-4', '5+'] } },
            { name: 'only_available', in: 'query', schema: { type: 'boolean' } },
            { name: 'sort', in: 'query', schema: { type: 'string', enum: ['price_asc', 'price_desc', 'popular'] } }
          ],
          responses: { '200': { description: 'Danh sách tour kèm lịch khởi hành & số chỗ trống thời gian thực' } }
        },
        post: {
          tags: ['Tours & Departures'],
          security: [{ bearerAuth: [] }],
          summary: 'Tạo mới tour du lịch (OPERATOR / ADMIN)',
          responses: { '201': { description: 'Đã tạo tour mới và cập nhật kho tri thức RAG' } }
        }
      },
      '/api/tours/{id}': {
        get: {
          tags: ['Tours & Departures'],
          summary: 'Xem chi tiết lịch trình, dịch vụ, bản đồ tuyến đường & các lịch khởi hành của tour',
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { '200': { description: 'Chi tiết tour' }, '404': { description: 'Không tìm thấy tour' } }
        },
        patch: {
          tags: ['Tours & Departures'],
          security: [{ bearerAuth: [] }],
          summary: 'Cập nhật thông tin tour (OPERATOR / ADMIN)',
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { '200': { description: 'Đã cập nhật tour' } }
        },
        delete: {
          tags: ['Tours & Departures'],
          security: [{ bearerAuth: [] }],
          summary: 'Lưu trữ tour (Chặn xóa nếu đang có lịch mở hoặc booking hoạt động theo FR-01)',
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { '200': { description: 'Đã chuyển sang Lưu trữ' }, '409': { description: 'Tour đang có lịch mở hoặc khách đặt' } }
        }
      },
      '/api/departures': {
        post: {
          tags: ['Tours & Departures'],
          security: [{ bearerAuth: [] }],
          summary: 'Tạo lịch khởi hành mới cho tour (OPERATOR / ADMIN)',
          responses: { '201': { description: 'Đã tạo lịch khởi hành' } }
        }
      },
      '/api/departures/{id}/seats': {
        get: {
          tags: ['Bookings & Seats'],
          summary: 'Lấy sơ đồ ghế thời gian thực theo loại xe (TOUR_BUS / COACH_SLEEPER)',
          parameters: [
            { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
            { name: 'vehicle_type', in: 'query', schema: { type: 'string', enum: ['TOUR_BUS', 'COACH_SLEEPER'] } }
          ],
          responses: { '200': { description: 'Sơ đồ ghế và danh sách ghế đã đặt' } }
        }
      },
      '/api/bookings/hold': {
        post: {
          tags: ['Bookings & Seats'],
          security: [{ bearerAuth: [] }],
          summary: 'Đặt giữ chỗ tạm thời 15 phút với Interactive Transaction chống Overbooking',
          responses: {
            '201': { description: 'Giữ chỗ 15 phút thành công' },
            '409': { description: 'INSUFFICIENT_SEATS hoặc SEAT_ALREADY_TAKEN' }
          }
        }
      },
      '/api/bookings': {
        get: {
          tags: ['Bookings & Seats'],
          security: [{ bearerAuth: [] }],
          summary: 'Danh sách đơn đặt tour (CUSTOMER xem đơn cá nhân, OPERATOR/ADMIN xem toàn bộ)',
          responses: { '200': { description: 'Danh sách booking kèm thông báo' } }
        }
      },
      '/api/payments/webhook': {
        post: {
          tags: ['Payments'],
          summary: 'Webhook thanh toán đặt cọc 30% & quyết toán 70% (Xác thực HMAC-SHA256 & Idempotent)',
          responses: { '200': { description: 'Xử lý giao dịch thành công' }, '403': { description: 'Chữ ký HMAC không hợp lệ' } }
        }
      },
      '/api/trips/best': {
        get: {
          tags: ['Chatbot AI & RAG'],
          summary: 'Tự động chấm điểm (thang 100) và xếp hạng những chuyến xe tốt nhất theo giao thông, giá, loại xe & ghế đẹp',
          parameters: [
            { name: 'destination', in: 'query', schema: { type: 'string' } },
            { name: 'budget_max', in: 'query', schema: { type: 'integer' } },
            { name: 'guests', in: 'query', schema: { type: 'integer' } },
            { name: 'vehicle_type', in: 'query', schema: { type: 'string', enum: ['TOUR_BUS', 'COACH_SLEEPER'] } }
          ],
          responses: { '200': { description: 'Danh sách Top chuyến xe tốt nhất kèm cụm ghế đẹp gợi ý' } }
        }
      },
      '/api/chatbot/message': {
        post: {
          tags: ['Chatbot AI & RAG'],
          summary: 'Trò chuyện với trợ lý Mây AI (Hybrid Vector/TF-IDF RAG + LLM Function Calling 7 Tools)',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                example: {
                  session_id: 'demo-session-01',
                  message: 'Tìm tour Đà Lạt 3 ngày 2 đêm tháng 12 ngân sách 4 triệu/người cho 2 người lớn'
                }
              }
            }
          },
          responses: {
            '200': { description: 'Phản hồi tư vấn dựa trên dữ liệu tour thật kèm trích dẫn RAG & thẻ gợi ý tour' },
            '429': { description: 'Vượt giới hạn tần suất (Rate limit)' }
          }
        }
      },
      '/api/chatbot/knowledge': {
        get: {
          tags: ['Chatbot AI & RAG'],
          security: [{ bearerAuth: [] }],
          summary: 'Xem thống kê kho tri thức Vector/RAG & tìm kiếm ngữ nghĩa thử nghiệm (OPERATOR / ADMIN)',
          parameters: [{ name: 'q', in: 'query', schema: { type: 'string' }, description: 'Truy vấn thử RAG' }],
          responses: { '200': { description: 'Danh sách chunks tri thức & kết quả truy xuất ngữ nghĩa' } }
        },
        post: {
          tags: ['Chatbot AI & RAG'],
          security: [{ bearerAuth: [] }],
          summary: 'Thêm mục FAQ mới hoặc đồng bộ lại kho tri thức RAG từ CSDL Tour (OPERATOR / ADMIN)',
          responses: { '200': { description: 'Đã cập nhật kho tri thức RAG' } }
        }
      },
      '/api/chatbot/config': {
        get: {
          tags: ['Chatbot AI & RAG'],
          security: [{ bearerAuth: [] }],
          summary: 'Lấy cấu hình hiện tại của Mây AI (System Prompt, LLM Provider, Guardrails, Thống kê)',
          responses: { '200': { description: 'Cấu hình Chatbot AI' } }
        },
        patch: {
          tags: ['Chatbot AI & RAG'],
          security: [{ bearerAuth: [] }],
          summary: 'Cập nhật cấu hình Mây AI (OPERATOR / ADMIN)',
          responses: { '200': { description: 'Đã cập nhật cấu hình Chatbot AI' } }
        }
      },
      '/api/chatbot/logs': {
        get: {
          tags: ['Chatbot AI & RAG'],
          security: [{ bearerAuth: [] }],
          summary: 'Xem nhật ký hội thoại Mây AI đã ẩn thông tin cá nhân PII (OPERATOR / ADMIN)',
          responses: { '200': { description: 'Nhật ký hội thoại & độ trễ phản hồi' } }
        }
      },
      '/api/reports/dashboard': {
        get: {
          tags: ['Operations & Audit'],
          security: [{ bearerAuth: [] }],
          summary: 'Báo cáo doanh thu, tỷ lệ lấp đầy & cảnh báo tour chưa đủ khách tối thiểu (OPERATOR / ADMIN)',
          responses: { '200': { description: 'Số liệu Dashboard điều hành' } }
        }
      },
      '/api/audit-logs': {
        get: {
          tags: ['Operations & Audit'],
          security: [{ bearerAuth: [] }],
          summary: 'Truy xuất nhật ký thao tác hệ thống chuỗi băm bất biến (Chỉ ADMIN)',
          responses: { '200': { description: 'Danh sách audit logs kèm trạng thái toàn vẹn chuỗi SHA-256' } }
        }
      }
    }
  };
}

function renderSwaggerHtml() {
  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Tài liệu OpenAPI · Mây Travel &amp; Mây AI</title>
  <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5.17.14/swagger-ui.css">
  <style>
    body { margin: 0; background: #F6F8FB; font-family: Inter, system-ui, sans-serif; }
    .topbar-may { background: #08243E; color: #fff; padding: 14px 24px; display: flex; align-items: center; justify-content: space-between; }
    .topbar-may a { color: #7DD3FC; text-decoration: none; font-size: 13px; font-weight: 600; margin-left: 16px; }
  </style>
</head>
<body>
  <div class="topbar-may">
    <div><strong>mây · OpenAPI 3.0 Documentation</strong> <span style="opacity:0.7;font-size:12px;margin-left:8px;">REST API, JWT HS256 &amp; Chatbot RAG</span></div>
    <div>
      <a href="/">Cổng Khách hàng</a>
      <a href="/admin">Cổng Điều hành</a>
      <a href="/api/openapi.json" target="_blank">openapi.json</a>
    </div>
  </div>
  <div id="swagger-ui"></div>
  <script src="https://unpkg.com/swagger-ui-dist@5.17.14/swagger-ui-bundle.js"></script>
  <script>
    window.onload = () => {
      SwaggerUIBundle({
        url: '/api/openapi.json',
        dom_id: '#swagger-ui',
        deepLinking: true,
        persistAuthorization: true
      });
    };
  </script>
</body>
</html>`;
}

module.exports = { getOpenApiSpec, renderSwaggerHtml };

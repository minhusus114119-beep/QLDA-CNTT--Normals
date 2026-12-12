# TASK BREAKDOWN: Hệ Thống Bán Tour Online + Chatbot AI Tư Vấn Tour (Kiến Trúc MVC)

> **Câu hỏi cốt lõi**: Công việc được **CHIA NHỎ** như thế nào để triển khai tuần tự theo kiến trúc MVC và các tiêu chuẩn nghiệm thu của `spec.md`?  
> *Lưu ý: Mỗi task gắn liền với file cụ thể cần tạo/sửa, phân loại rõ ràng theo cấu trúc Model - View - Controller, và có tiêu chí hoàn thành đo lường được.*

---

## Tiến Độ Tổng Quan Các Milestone

- [x] **Milestone 1 (M1)**: Nền tảng hệ thống, Prisma Schema CSDL, Phân quyền RBAC & Seed dữ liệu mẫu
- [x] **Milestone 2 (M2)**: Quản lý Tour & Lịch khởi hành (Model, Controller, View danh sách & bộ lọc)
- [x] **Milestone 3 (M3)**: Đặt chỗ, Giữ chỗ 15 phút & Chống bán vượt chỗ (Zero Overbooking Transaction)
- [x] **Milestone 4 (M4)**: Thanh toán đặt cọc trực tuyến, Webhook Idempotent & Email xác nhận
- [x] **Milestone 5 (M5)**: Quản lý Điều hành & Hướng dẫn viên, Giải thuật hoàn tiền & Cảnh báo trùng lịch
- [x] **Milestone 6 (M6)**: Báo cáo số liệu điều hành, Tỷ lệ lấp đầy & Cảnh báo tour có nguy cơ hủy
- [x] **Milestone 7 (M7)**: Chatbot AI tư vấn tour (System Prompt, Tool Calling nội bộ & Bộ 20 test cases đạt 100%)
- [x] **Milestone 8 (M8)**: Tính năng Mức Tốt (Chatbot tạo giữ chỗ, Tra cứu đơn, Tour thiết kế riêng, Blog, Giao diện Mây Figma 31 màn hình)
- [x] **Milestone 9 (M9)**: Kiểm thử toàn diện (38 Unit/Bot tests + E2E MVC tests PASS 100%) đối chiếu AC-01 -> AC-12 & Hoàn thiện bàn giao

---

## Chi Tiết Các Giai Đoạn & Đầu Việc (Checklist)

### Giai đoạn 1: M1 - Thiết Lập Nền Tảng & Mô Hình Dữ Liệu MVC (Setup & Models)

- [x] **Task 1.1**: Khởi tạo cấu hình dự án và script chạy ứng dụng/kiểm thử.
  - *Files*: `package.json`, `tsconfig.json`
- [x] **Task 1.2**: Định nghĩa Prisma Schema cho 10 thực thể dữ liệu theo `plan.md`.
  - *File*: `src/models/prisma/schema.prisma`
- [x] **Task 1.3**: Xây dựng module cấu hình biến môi trường & kết nối CSDL tập trung kèm Mutex Lock cho Transaction.
  - *Files*: `src/config/env.js`, `src/config/database.js`
- [x] **Task 1.4**: Triển khai xác thực phiên Token và Middleware phân quyền theo 5 vai trò (RBAC).
  - *Files*: `src/models/user.model.js`, `src/middlewares/auth.middleware.js`
- [x] **Task 1.5**: Xây dựng script Seed dữ liệu mẫu ban đầu (8 tour Mây Travel, 10 lịch khởi hành, 4 HDV, Blog, Tour riêng, tài khoản demo).
  - *File*: `src/seed/seed.js`

---

### Giai đoạn 2: M2 - Tour & Lịch Khởi Hành (CRUD, Search & Multi-Filter)

- [x] **Task 2.1**: Xây dựng Model & Data Access Object cho Tour và Lịch Khởi Hành.
  - *File*: `src/models/tour.model.js`
- [x] **Task 2.2**: Xây dựng `TourController` xử lý các yêu cầu API lọc theo điểm đến, ngân sách, danh mục, thời lượng, còn chỗ và sắp xếp.
  - *File*: `src/controllers/tour.controller.js`
- [x] **Task 2.3**: Xây dựng Giao diện (Views) cho Khách hàng theo thiết kế Mây Figma: Trang chủ, Danh sách tour, Bộ lọc & Chi tiết tour.
  - *Files*: `public/index.html`, `public/styles.css`, `public/app.js`
- [x] **Task 2.4**: Xây dựng Giao diện (Views) cho Điều hành: Quản lý Tour & Lịch khởi hành.
  - *Files*: `public/index.html`, `public/app.js`

---

### Giai đoạn 3: M3 - Đặt Chỗ, Giữ Chỗ 15 Phút & Chống Bán Vượt (Zero Overbooking)

- [x] **Task 3.1**: Xây dựng Model & Queries cho Booking.
  - *File*: `src/models/booking.model.js`
- [x] **Task 3.2**: Hiện thực `BookingService` với Interactive Transaction và Mutex Lock chống bán vượt chỗ.
  - *Files*: `src/services/booking.service.js`, `src/services/booking.service.ts`
- [x] **Task 3.3**: Hiện thực `BookingController` tiếp nhận yêu cầu đặt tour và giữ chỗ 15 phút.
  - *File*: `src/controllers/booking.controller.js`
- [x] **Task 3.4**: Hiện thực cơ chế phòng vệ kép tự động giải phóng chỗ quá hạn 15 phút (Lazy check + Background Cron 30s).
  - *Files*: `src/services/booking.service.js`, `src/server.js`
- [x] **Task 3.5**: Xây dựng Giao diện Đặt Chỗ 2 bước (`01 Thông tin — 02 Thanh toán`) kèm đếm ngược 15 phút.
  - *Files*: `public/index.html`, `public/app.js`

---

### Giai đoạn 4: M4 - Thanh Toán Đặt Cọc & Webhook An Toàn (Payments & Notifications)

- [x] **Task 4.1**: Tích hợp quy trình tạo checkout cọc 30% & quyết toán 70%.
  - *Files*: `src/services/payment.service.js`, `src/services/payment.service.ts`
- [x] **Task 4.2**: Xây dựng `PaymentController` & Xử lý Webhook an toàn (HMAC SHA256, Idempotent, xử lý thanh toán muộn khi hết hạn).
  - *File*: `src/controllers/payment.controller.js`
- [x] **Task 4.3**: Xây dựng `EmailService` ghi nhận thông báo xác nhận cọc, quyết toán và hoàn huỷ.
  - *File*: `src/services/email.service.js`
- [x] **Task 4.4**: Xây dựng Giao diện Đơn của tôi (`Đơn của tôi`) & nút thanh toán phần còn lại 70%.
  - *File*: `public/app.js`

---

### Giai đoạn 5: M5 - Điều Hành & HDV, Quản Lý Hoàn Tiền & Trùng Lịch (Operations)

- [x] **Task 5.1**: Hiện thực `RefundService` với thuật toán tính tiền hoàn theo BR-03.
  - *Files*: `src/services/refund.service.js`, `src/services/refund.service.ts`
- [x] **Task 5.2**: Hiện thực `GuideService` & `GuideController` kiểm tra xung đột trùng lịch trình và điểm danh hành khách.
  - *Files*: `src/services/guide.service.js`, `src/services/guide.service.ts`, `src/controllers/guide.controller.js`
- [x] **Task 5.3**: Xây dựng Giao diện Điều hành Quản lý Đặt chỗ, Huỷ/Hoàn tiền & Phân công HDV (Sidebar Navy 8 mục).
  - *Files*: `public/index.html`, `public/app.js`
- [x] **Task 5.4**: Xây dựng Giao diện Hướng dẫn viên (`Lịch của tôi` & `Danh sách khách` điểm danh tại điểm đón).
  - *Files*: `public/index.html`, `public/app.js`

---

### Giai đoạn 6: M6 - Báo Cáo & Thống Kê Điều Hành (Dashboard & Alerts)

- [x] **Task 6.1**: Xây dựng `ReportController` tính toán doanh thu, giá trị đơn TB, tỷ lệ lấp đầy, doanh thu theo điểm đến.
  - *File*: `src/controllers/report.controller.js`
- [x] **Task 6.2**: Hiện thực cảnh báo nguy cơ hủy tour do không đủ số khách tối thiểu trước hạn chốt.
  - *File*: `src/controllers/report.controller.js`
- [x] **Task 6.3**: Xây dựng Giao diện Dashboard & Báo cáo kinh doanh trực quan.
  - *File*: `public/app.js`

---

### Giai đoạn 7: M7 - Chatbot AI Tư Vấn Tour (Mây AI)

- [x] **Task 7.1**: Xây dựng logic đánh giá & kiểm soát hành vi Chatbot (Truthfulness, từ chối ngoài phạm vi, 1 câu hỏi/lượt).
  - *Files*: `src/services/chatbot.service.js`, `src/services/chatbot.service.ts`
- [x] **Task 7.2**: Hiện thực `ChatbotController` & Rate Limiter bảo vệ API khỏi lạm dụng.
  - *Files*: `src/controllers/chatbot.controller.js`, `src/middlewares/rate-limit.middleware.js`
- [x] **Task 7.3**: Xây dựng Giao diện Mây AI (Full Flow 8 màn hình + Floating Sheet + React Motion Component).
  - *Files*: `public/index.html`, `public/app.js`, `src/views/chatbot/MayAIChatView.tsx`
- [x] **Task 7.4**: Chạy bộ kiểm thử 20 kịch bản Chatbot đạt 20/20 (100% >= 80%).
  - *Files*: `tests/test-runner.js`, `tests/chatbot/chatbot-eval.test.ts`

---

### Giai đoạn 8: M8 - Tính Năng Mức Tốt (Should Have Enhancements)

- [x] **Task 8.1**: Mở rộng Chatbot hỗ trợ hội thoại nhiều lượt (`trip_plan`), tra cứu đơn và đặt giữ chỗ ngay trong chat.
  - *File*: `src/controllers/chatbot.controller.js`
- [x] **Task 8.2**: Xây dựng Tính năng Yêu Cầu Tour Thiết Kế Riêng (`Tour thiết kế riêng` & Điều hành báo giá).
  - *Files*: `src/models/custom-tour.model.js`, `src/controllers/custom-tour.controller.js`, `public/app.js`
- [x] **Task 8.3**: Xây dựng Tính năng Blog Trải Nghiệm Du Lịch (`Chuyện những chuyến đi` & Điều hành duyệt bài).
  - *Files*: `src/models/blog.model.js`, `src/controllers/blog.controller.js`, `public/app.js`

---

### Giai đoạn 9: M9 - Kiểm Thử Toàn Diện & Đóng Gói Nghiệm Thu (Verification & Polish)

- [x] **Task 9.1**: Chạy bộ kiểm thử Unit Tests & 20 kịch bản Chatbot AI (`tests/test-runner.js`) -> 38/38 PASS.
- [x] **Task 9.2**: Chạy bộ kiểm thử Tích hợp E2E toàn hệ thống MVC (`tests/integration/mvc-e2e.test.js`) -> PASS 100% (bao gồm AC-01 -> AC-12, RBAC 403, Concurrent Overbooking 409, HDV Conflict 409).
- [x] **Task 9.3**: Hoàn thiện giao diện Responsive Mobile-First cho Khách hàng & HDV + Workspace Desktop cho Điều hành theo 31 màn hình Figma.
- [x] **Task 9.4**: Đối chiếu bảng Tiêu chuẩn Nghiệm thu và hoàn thiện tài liệu dự án (`spec.md`, `plan.md`, `tasks.md`, `README.md`).

### Giai đoạn 10: M10 - Hoàn Thiện Trang Đơn Của Tôi & Vé Điện Tử (My Orders & E-Ticket)

- [x] **Task 10.1**: Bổ sung dữ liệu làm giàu đơn hàng (`guide`, `payments`, `refundPreview`, lazy hold expiration) trong `BookingModel` và kiểm tra quyền sở hữu tại `BookingController.detail`.
  - *Files*: `src/models/booking.model.js`, `src/controllers/booking.controller.js`
- [x] **Task 10.2**: Bổ sung dữ liệu mẫu đa trạng thái cho khách hàng mẫu trong `src/seed/seed.js` (không ảnh hưởng số chỗ chuyến `dep-pq-1812`).
  - *File*: `src/seed/seed.js`
- [x] **Task 10.3**: Hoàn thiện giao diện `Đơn của tôi` (`orders`) và màn hình `Chi tiết đơn & Vé điện tử` (`order_detail`) với tìm kiếm, đếm ngược `PENDING_HOLD`, thanh toán cọc/quyết toán 70% qua modal chọn cổng, và modal hủy đơn xem trước hoàn tiền BR-03.
  - *File*: `public/app.js`
- [x] **Task 10.4**: Bổ sung kiểm thử E2E & Unit cho AC-13 trong `tests/integration/mvc-e2e.test.js` và chạy toàn bộ bộ kiểm thử.
  - *Files*: `tests/integration/mvc-e2e.test.js`, `tests/test-runner.js`

### Giai đoạn 11: M11 - Vé Tour Xe, Thông Báo Đặt Vé & Bản Đồ Lịch Trình Trạm Dừng Chân

- [x] **Task 11.1**: Bổ sung tour **TP.HCM – Nha Trang** (cùng Trạm dừng chân Bò Sữa Long Thành và các trạm dọc tuyến) cũng như thông tin chuyến xe, mã hiệu xe, bến xe, giờ xuất phát/dự kiến đến và tọa độ tuyến đường cho toàn bộ tour trong `src/seed/seed.js`.
  - *File*: `src/seed/seed.js`
- [x] **Task 11.2**: Triển khai cấp số ghế tự động không trùng, lưu & truy vấn thông báo đặt vé (`notifications`) và endpoint đánh dấu đã đọc `POST /api/notifications/read`.
  - *Files*: `src/config/database.js`, `src/models/booking.model.js`, `src/controllers/booking.controller.js`, `src/controllers/payment.controller.js`, `src/server.js`
- [x] **Task 11.3**: Nâng cấp giao diện `Đơn của tôi` với huy hiệu & danh sách thông báo đặt vé, tab `Chi tiết vé` đầy đủ thông tin chuyến xe/bến xe/ghế và tab kế bên `Lịch trình & Bản đồ` có phóng to/thu nhỏ, vẽ tuyến đường và bấm vào trạm dừng chân (như Trạm Bò Long Thành) xem lịch sử, đặc sản & mặt hàng bán chạy.
  - *Files*: `public/index.html`, `public/app.js`
- [x] **Task 11.4**: Bổ sung kiểm thử E2E & Unit cho AC-14 và chạy toàn bộ test suite.
  - *Files*: `tests/integration/mvc-e2e.test.js`, `tests/test-runner.js`
- [x] **Task 11.5**: Hoàn thiện lưu & hiển thị thông báo vé tour đăng ký của khách cho cả Khách hàng (`GET /api/notifications`, xem toàn bộ lịch sử, cập nhật badge khi giữ chỗ/huỷ) và Điều hành/Admin (`/admin` modal thông báo), đồng thời đồng bộ bảng `Notification` & các trường vé xe vào `src/models/prisma/schema.prisma`.
  - *Files*: `src/models/prisma/schema.prisma`, `src/models/booking.model.js`, `src/controllers/booking.controller.js`, `src/server.js`, `public/app.js`, `public/admin.html`, `public/admin.js`, `tests/test-runner.js`, `tests/integration/mvc-e2e.test.js`

### Giai đoạn 12: M12 - Hồ Sơ Người Dùng, Ẩn Cổng Quản Lý & Admin Quản Trị User trên Supabase

- [x] **Task 12.1**: Bổ sung `avatarUrl`, `address`, `dateOfBirth`, `gender`, `guideId` vào model `User` trong `src/models/prisma/schema.prisma` và đồng bộ lên Supabase (`prisma db push`).
  - *File*: `src/models/prisma/schema.prisma`
- [x] **Task 12.2**: Xây dựng đồng bộ `User` với Supabase (`PrismaClient`) trong `src/models/user.model.js` và các endpoint `GET /api/auth/me`, `PATCH /api/auth/profile`, `PATCH /api/users/:id` trong `src/server.js`.
  - *Files*: `src/models/user.model.js`, `src/server.js`
- [x] **Task 12.3**: Ẩn các liên kết vào cổng Admin/HDV khỏi giao diện khách hàng (`public/index.html`, `public/app.js`) và hoàn thiện form chỉnh sửa ảnh đại diện + thông tin cá nhân ở **Tài khoản của tôi** (`public/app.js`) cùng modal **Chỉnh sửa người dùng** ở `/admin` (`public/admin.js`).
  - *Files*: `public/index.html`, `public/app.js`, `public/admin.js`
- [x] **Task 12.4**: Bổ sung unit test & E2E test cho AC-15 và chạy toàn bộ bộ kiểm thử.
  - *Files*: `tests/test-runner.js`, `tests/integration/mvc-e2e.test.js`

### Giai đoạn 13: M13 - Chọn Ghế Trước Khi Đặt Tour & Phân Loại Xe Du Lịch / Xe Khách

- [x] **Task 13.1**: Mở rộng `BookingModel` hỗ trợ `generateSeatPool(maxSeats, vehicleType)`, `getDepartureSeatMap`, kiểm tra trùng ghế `SEAT_ALREADY_TAKEN`, lưu `vehicleType` / `vehicleInfo` và chèn thông tin xe vào thông báo.
  - *Files*: `src/models/booking.model.js`, `src/controllers/booking.controller.js`, `src/controllers/payment.controller.js`, `src/server.js`, `src/seed/seed.js`
- [x] **Task 13.2**: Bổ sung giao diện chọn loại xe (`Xe du lịch` vs `Xe khách`) và sơ đồ chọn ghế (ghế đã đặt màu đỏ không thể tích) vào form `Thông tin đặt chỗ`, đồng thời hiển thị đúng chế độ chạy thẳng không trạm (`Xe du lịch`) vs có trạm (`Xe khách`) tại `Đơn của tôi`.
  - *File*: `public/app.js`
- [x] **Task 13.3**: Bổ sung kiểm thử Unit & E2E cho AC-16 và chạy toàn bộ test suite.
  - *Files*: `tests/test-runner.js`, `tests/integration/mvc-e2e.test.js`

### Giai đoạn 14: M14 - Bản Đồ Vị Trí Khách Hàng, Tuyến Cố Định & Giao Thông Xanh/Vàng/Đỏ

- [x] **Task 14.1**: Bổ sung `isFixedRoute: true`, tọa độ tuyến thực tế và `trafficSegments` (`CLEAR`/`MODERATE`/`JAM`) cho toàn bộ tour trong `src/seed/seed.js` và backfill không làm mất đơn hiện tại trong `src/server.js`.
  - *Files*: `src/seed/seed.js`, `src/server.js`
- [x] **Task 14.2**: Nâng cấp bản đồ `order_detail` trong `public/app.js`: dùng OpenStreetMap + `invalidateSize()`, hiển thị marker vị trí khách (`Geolocation`), điểm đến kết thúc, tuyến đường cố định không tự đổi đường và tô 3 màu giao thông (`Xanh` / `Vàng` / `Đỏ`).
  - *File*: `public/app.js`
- [x] **Task 14.3**: Bổ sung kiểm thử E2E cho AC-17 và chạy toàn bộ test suite.
  - *File*: `tests/integration/mvc-e2e.test.js`

### Giai đoạn 15: M15 - Kho Tri Thức Vector RAG, 7 Tools Nội Bộ & Quản Trị Mây AI (TOUR-5 & TOUR-9 — Nguyễn Đức Cường)

- [x] **Task 15.1**: Chuẩn hóa toàn bộ dữ liệu Tour nội địa, Lịch khởi hành, Lịch trình từng ngày, Trạm dừng chân, Chính sách BR-03, Blog & FAQ vào Vector Store (TF-IDF Bi-gram tiếng Việt + Cosine Similarity).
  - *File*: `src/services/rag-knowledge.service.js`
- [x] **Task 15.2**: Hiện thực 8 công cụ AI nội bộ (gồm `find_best_vehicle_trips` tự động chấm điểm tìm chuyến xe & ghế đẹp tốt nhất) kèm PII Masking.
  - *Files*: `src/services/trip-optimizer.service.js`, `src/services/chatbot-tools.service.js`
- [x] **Task 15.3**: Xây dựng động cơ AI LLM API Function Calling thực thụ (Gemini / Groq / OpenAI / Claude + lịch sử đoạn chat nhiều lượt), bộ lọc chống Prompt Injection, ghi log hội thoại và API `/api/trips/best`, `/api/chatbot/history`, `/api/chatbot/api-key`.
  - *Files*: `src/services/llm-client.service.js`, `src/services/chatbot.service.js`, `src/controllers/chatbot.controller.js`, `src/server.js`
- [x] **Task 15.4**: Nâng cấp khung chat Mây AI hiển thị thẻ **Chuyến xe tốt nhất** (1 chạm giữ cụm ghế đẹp) và trang quản trị **09 Mây AI & Kho RAG** tại `/admin`.
  - *Files*: `public/app.js`, `public/admin.html`, `public/admin.js`

### Giai đoạn 16: M16 - Bảo Mật JWT HS256, Audit Log Chuỗi Băm, OpenAPI 3.0 & Đồng Bộ 11 Bảng Supabase (WBS 3.1, 4.2 — Nguyễn Đức Cường)

- [x] **Task 16.1**: Xây dựng dịch vụ đồng bộ không phá hủy (Non-destructive Upsert & Write-through) cho toàn bộ 11 bảng Prisma lên Supabase PostgreSQL Cloud.
  - *Files*: `src/services/supabase-sync.service.js`, `src/seed/supabase-sync.js`, `src/models/*.js`
- [x] **Task 16.2**: Nâng cấp xác thực JWT chuẩn RFC 7519 (`HS256` ký bằng `JWT_SECRET`), nhật ký truy vết chuỗi băm SHA-256 bất biến (`AuditLogService`) và bổ sung API cập nhật/lưu trữ an toàn Tour & Lịch khởi hành (`FR-01`).
  - *Files*: `src/middlewares/auth.middleware.js`, `src/services/audit-log.service.js`, `src/controllers/tour.controller.js`, `src/server.js`
- [x] **Task 16.3**: Xuất bản tài liệu REST API chuẩn OpenAPI 3.0 (`/api/openapi.json` & Swagger UI `/api/docs`) và endpoint giám sát `/api/health`.
  - *Files*: `src/services/openapi.service.js`, `src/server.js`

### Giai đoạn 17: M17 - DevOps Cloud/SSL & Kiểm Thử Toàn Diện 35 Kịch Bản AI + Chịu Tải Đồng Thời (TOUR-12 & WBS 5.2 — Nguyễn Đức Cường)

- [x] **Task 17.1**: Đóng gói cấu hình triển khai Production (`Dockerfile`, `docker-compose.yml`, Nginx Reverse Proxy SSL/TLS `deploy/nginx/ssl-default.conf`, `render.yaml`).
  - *Files*: `Dockerfile`, `docker-compose.yml`, `deploy/nginx/ssl-default.conf`, `render.yaml`, `package.json`
- [x] **Task 17.2**: Mở rộng bộ kiểm thử đánh giá Mây AI lên **35 kịch bản (≥ 30 câu)**, bổ sung kiểm thử bảo mật JWT/Audit/PII/Prompt-Injection và kiểm thử đặt chỗ đồng thời **20 yêu cầu cùng lúc** (`Zero Overbooking`).
  - *Files*: `tests/test-runner.js`, `tests/chatbot/chatbot-eval.test.ts`, `tests/integration/mvc-e2e.test.js`

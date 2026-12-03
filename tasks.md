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

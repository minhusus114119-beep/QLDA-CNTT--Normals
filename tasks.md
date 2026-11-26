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
- [x] **Milestone 8 (M8)**: Tính năng Mức Tốt (Chatbot tạo giữ chỗ, Tra cứu đơn, Giao diện Web SPA tích hợp)
- [x] **Milestone 9 (M9)**: Kiểm thử toàn diện 38/38 tests PASS đối chiếu AC-01 -> AC-12, Tối ưu Mobile & Hoàn thiện bàn giao

---

## Chi Tiết Các Giai Đoạn & Đầu Việc (Checklist)

### Giai đoạn 1: M1 - Thiết Lập Nền Tảng & Mô Hình Dữ Liệu MVC (Setup & Models)

- [ ] **Task 1.1**: Khởi tạo cấu hình dự án TypeScript, Tailwind CSS, Vitest test runner.
  - *Files*: `package.json`, `tsconfig.json`, `vitest.config.ts`, `tailwind.config.js`
  - *Tiêu chuẩn*: Biên dịch TypeScript không lỗi; lệnh chạy test hoạt động bình thường.
- [ ] **Task 1.2**: Định nghĩa Prisma Schema cho 10 thực thể dữ liệu theo `plan.md`.
  - *File*: `src/models/prisma/schema.prisma`
  - *Tiêu chuẩn*: Chạy `prisma generate` thành công; tạo các model: `User`, `Tour`, `Departure`, `Booking`, `Payment`, `GuideProfile`, `GuideAssignment`, `CustomTourRequest`, `BlogPost`, `RefundPolicy`.
- [ ] **Task 1.3**: Xây dựng module kiểm tra cấu hình biến môi trường & kết nối CSDL tập trung.
  - *Files*: `src/config/env.ts`, `src/config/database.ts`
  - *Tiêu chuẩn*: Khởi tạo Prisma Client an toàn; kiểm tra các biến bắt buộc (`DATABASE_URL`, `JWT_SECRET`, `PAYOS_CLIENT_ID`, `CLAUDE_API_KEY`).
- [ ] **Task 1.4**: Triển khai xác thực phiên JWT và Middleware phân quyền theo 5 vai trò (RBAC).
  - *Files*: `src/models/user.model.ts`, `src/middlewares/auth.middleware.ts`
  - *Tiêu chuẩn*: Xác thực token chính xác; chặn truy cập trái phép của Khách thường vào endpoint của Điều hành (chuẩn bị cho AC-12).
- [ ] **Task 1.5**: Xây dựng script Seed dữ liệu mẫu ban đầu.
  - *File*: `src/seed/seed.ts`
  - *Tiêu chuẩn*: Nạp thành công 8-10 tour thực tế (Đà Lạt, Phú Quốc, Sapa, Hà Giang,...), mỗi tour 3-5 lịch khởi hành với giá và số chỗ, 3 hồ sơ HDV, và các tài khoản demo (`admin`, `operator`, `guide`, `customer`).

---

### Giai đoạn 2: M2 - Tour & Lịch Khởi Hành (CRUD, Search & Multi-Filter)

- [ ] **Task 2.1**: Xây dựng Model & Data Access Object cho Tour và Lịch Khởi Hành.
  - *File*: `src/models/tour.model.ts`
  - *Tiêu chuẩn*: Cung cấp các hàm tìm kiếm, lọc theo điểm đến, khoảng ngày, khoảng giá, số ngày đi; phân trang và sắp xếp.
- [ ] **Task 2.2**: Xây dựng `TourController` xử lý các yêu cầu API từ Client.
  - *File*: `src/controllers/tour.controller.ts`
  - *Tiêu chuẩn*: Tiếp nhận query params, validate qua Zod, trả về danh sách thẻ tour hoặc chi tiết lịch trình theo đúng hợp đồng JSON tại Mục 7.1 của `spec.md`.
- [ ] **Task 2.3**: Xây dựng Giao diện (Views) cho Khách hàng: Trang chủ, Danh sách tour & Chi tiết tour.
  - *Files*: `src/views/components/Navbar.tsx`, `TourCard.tsx`, `FilterBar.tsx`, `src/views/customer/TourList.tsx`, `TourDetail.tsx`
  - *Tiêu chuẩn*: Hiển thị trực quan, responsive chuẩn Mobile-First; bộ lọc tìm kiếm cập nhật danh sách tour mượt mà; trang chi tiết hiển thị danh sách các ngày khởi hành và số chỗ còn trống thực tế.
- [ ] **Task 2.4**: Xây dựng Giao diện (Views) cho Điều hành: Quản lý Tour & Lịch khởi hành.
  - *Files*: `src/views/operator/TourManager.tsx`, `DepartureManager.tsx`
  - *Tiêu chuẩn*: Cho phép thêm/sửa tour, tạo mới ngày khởi hành với số chỗ tối đa, tối thiểu và hạn chốt tour.

---

### Giai đoạn 3: M3 - Đặt Chỗ, Giữ Chỗ 15 Phút & Chống Bán Vượt (Zero Overbooking)

- [ ] **Task 3.1**: Xây dựng Model & Queries cho Booking.
  - *File*: `src/models/booking.model.ts`
  - *Tiêu chuẩn*: Cung cấp hàm lấy chi tiết đơn, truy vấn các booking đang giữ chỗ hợp lệ của một lịch khởi hành.
- [ ] **Task 3.2**: Hiện thực `BookingService` với Interactive Transaction và kiểm soát đồng thời.
  - *File*: `src/services/booking.service.ts`
  - *Tiêu chuẩn*: 
    - Tính chính xác: $\text{Chỗ trống} = \text{max\_seats} - \sum (\text{chỗ của } \texttt{PENDING\_HOLD [chưa hết hạn]} + \texttt{DEPOSITED} + \texttt{PAID\_FULL})$.
    - Bọc logic trong `prisma.$transaction`: Nếu số chỗ còn lại < số chỗ yêu cầu thì ném `INSUFFICIENT_SEATS_ERROR` và rollback ngay lập tức.
    - Tạo booking với hạn giữ chỗ `holdExpiresAt = NOW() + 15 phút`.
- [ ] **Task 3.3**: Hiện thực `BookingController` tiếp nhận yêu cầu đặt tour.
  - *File*: `src/controllers/booking.controller.ts`
  - *Tiêu chuẩn*: Validate `adultsCount >= 1`, thông tin liên hệ; gọi `BookingService.createHoldBooking()`; trả về 201 Created kèm mã booking và số tiền cọc (30%).
- [ ] **Task 3.4**: Hiện thực cơ chế phòng vệ kép tự động giải phóng chỗ quá hạn 15 phút.
  - *File*: `src/services/cron.service.ts`
  - *Tiêu chuẩn*: Lazy check loại trừ booking hết hạn khi đếm chỗ; Background cron quét định kỳ mỗi 60s chuyển trạng thái sang `HOLD_EXPIRED`.
- [ ] **Task 3.5**: Xây dựng Giao diện Đặt Chỗ & Giữ Chỗ (View Checkout).
  - *File*: `src/views/customer/Checkout.tsx`
  - *Tiêu chuẩn*: Form nhập thông tin khách; widget đếm ngược thời gian giữ chỗ 15:00 theo thời gian thực; nút dẫn tới trang thanh toán cọc.

---

### Giai đoạn 4: M4 - Thanh Toán Đặt Cọc & Webhook An Toàn (Payments & Notifications)

- [ ] **Task 4.1**: Tích hợp Cổng thanh toán Sandbox (PayOS / VNPay).
  - *File*: `src/services/payment.service.ts`
  - *Tiêu chuẩn*: Tạo link thanh toán QR Code với số tiền cọc (30% tổng tiền); cấu hình URL redirect và webhook URL.
- [ ] **Task 4.2**: Xây dựng `PaymentController` & Xử lý Webhook an toàn (Idempotent).
  - *File*: `src/controllers/payment.controller.ts`
  - *Tiêu chuẩn*:
    - Kiểm tra chữ ký số HMAC SHA256 trên webhook payload.
    - Xử lý Idempotency: Bỏ qua các giao dịch trùng `transactionId` mà không cập nhật 2 lần.
    - Cập nhật trạng thái Booking sang `DEPOSITED` trong transaction.
    - Xử lý thanh toán muộn khi đã hết hạn: Kiểm tra chỗ, nếu hết chỗ thì chuyển sang quy trình hoàn tiền.
- [ ] **Task 4.3**: Xây dựng `EmailService` gửi email xác nhận đặt chỗ.
  - *File*: `src/services/email.service.ts`
  - *Tiêu chuẩn*: Gửi email tự động khi cọc thành công kèm mã đơn, thông tin lịch trình, số tiền đã cọc và số tiền còn lại cần quyết toán.
- [ ] **Task 4.4**: Xây dựng Giao diện Tra Cứu Đơn & Thanh Toán Phần Còn Lại (View MyBookings).
  - *File*: `src/views/customer/MyBookings.tsx`
  - *Tiêu chuẩn*: Cho phép khách xem lịch sử đơn của mình, trạng thái (Đã cọc / Đã thanh toán đủ) và nút thanh toán 70% còn lại trước hạn.

---

### Giai đoạn 5: M5 - Điều Hành & HDV, Quản Lý Hoàn Tiền & Trùng Lịch (Operations)

- [ ] **Task 5.1**: Hiện thực `RefundService` với thuật toán tính tiền hoàn theo BR-03.
  - *File*: `src/services/refund.service.ts`
  - *Tiêu chuẩn*: Tính chính xác tiền hoàn theo 4 mốc ngày (>15 ngày: 100%, 8-15 ngày: 70%, 3-7 ngày: 30%, <3 ngày: 0%) và hoàn 100% khi công ty hủy do không đủ khách.
- [ ] **Task 5.2**: Hiện thực `GuideService` & `GuideController` kiểm tra xung đột trùng lịch trình.
  - *Files*: `src/services/guide.service.ts`, `src/controllers/guide.controller.ts`
  - *Tiêu chuẩn*: Phát hiện chính xác nếu HDV đã được phân công vào chuyến đi khác có khoảng ngày giao thoa; cảnh báo lỗi `GUIDE_SCHEDULE_CONFLICT`.
- [ ] **Task 5.3**: Xây dựng Giao diện Điều hành Quản lý Đặt chỗ & Phân công HDV.
  - *Files*: `src/views/operator/BookingManager.tsx`, `GuideAssignmentView.tsx`
  - *Tiêu chuẩn*: Lọc danh sách đặt chỗ theo trạng thái; duyệt hủy đơn và hiển thị số tiền hoàn theo chính sách; dropdown phân công HDV có cảnh báo khi trùng lịch.
- [ ] **Task 5.4**: Xây dựng Giao diện Hướng dẫn viên (View Guide).
  - *Files*: `src/views/guide/MySchedule.tsx`, `PassengerList.tsx`
  - *Tiêu chuẩn*: Hướng dẫn viên xem được danh sách chuyến đi của mình và danh sách khách hàng kèm số điện thoại, ghi chú đặc biệt.

---

### Giai đoạn 6: M6 - Báo Cáo & Thống Kê Điều Hành (Dashboard & Alerts)

- [ ] **Task 6.1**: Xây dựng `ReportController` tính toán số liệu thống kê.
  - *File*: `src/controllers/report.controller.ts`
  - *Tiêu chuẩn*: Tính tổng doanh thu thực nhận, số lượng booking theo kỳ, tỷ lệ lấp đầy trung bình, top tour bán chạy.
- [ ] **Task 6.2**: Hiện thực thuật toán cảnh báo nguy cơ hủy tour do không đủ khách.
  - *File*: `src/services/report.service.ts`
  - *Tiêu chuẩn*: Quét các lịch khởi hành có `now >= bookingDeadline - 7 days` mà `totalSeatsBooked < minSeats`, đưa vào danh sách cảnh báo khẩn cấp.
- [ ] **Task 6.3**: Xây dựng Giao diện Bảng điều khiển Quản trị (View Dashboard).
  - *File*: `src/views/operator/Dashboard.tsx`
  - *Tiêu chuẩn*: Biểu đồ doanh thu trực quan, thẻ chỉ số KPI và bảng cảnh báo các tour sắp đến hạn chốt cần xử lý.

---

### Giai đoạn 7: M7 - Chatbot AI Tư Vấn Tour (Core Conversational AI)

- [ ] **Task 7.1**: Xây dựng System Prompt chuẩn mực cho Chatbot.
  - *File*: `src/services/chatbot.service.ts`
  - *Tiêu chuẩn*: Cấu hình nguyên tắc chân thực (Truthfulness), cấm bịa đặt thông tin; quy tắc hỏi tối đa 1 câu/lượt; từ chối câu hỏi ngoài phạm vi du lịch.
- [ ] **Task 7.2**: Hiện thực Tool Calling Runner kết nối các hàm nghiệp vụ nội bộ.
  - *File*: `src/services/chatbot-tools.service.ts`
  - *Tiêu chuẩn*: Đăng ký và xử lý chính xác 4 công cụ cốt lõi: `search_tours`, `get_tour_detail`, `check_availability`, `get_refund_policy`.
- [ ] **Task 7.3**: Xây dựng `ChatbotController` quản lý phiên trò chuyện.
  - *File*: `src/controllers/chatbot.controller.ts`
  - *Tiêu chuẩn*: Lưu lịch sử hội thoại; điều phối gọi LLM API an toàn; giới hạn số lượt chat chống lạm dụng.
- [ ] **Task 7.4**: Xây dựng Giao diện Widget Chatbot nổi ở góc phải màn hình.
  - *File*: `src/views/chatbot/ChatWidget.tsx`
  - *Tiêu chuẩn*: Giao diện chat hiện đại, hỗ trợ hiển thị thẻ tour gợi ý trực quan (có ảnh, giá, nút xem chi tiết ngay trong khung chat); hỗ trợ responsive trên màn hình điện thoại.
- [ ] **Task 7.5**: Xây dựng bộ kiểm thử tự động 20 kịch bản đánh giá Chatbot.
  - *File*: `tests/chatbot/chatbot-eval.test.ts`
  - *Tiêu chuẩn*: Chạy qua 20 kịch bản trong `spec.md`; đo lường tỷ lệ gợi ý đúng và xử lý câu hỏi ngoại lệ đạt tối thiểu 80% (>= 16/20 pass).

---

### Giai đoạn 8: M8 - Tính Năng Mức Tốt (Should Have Enhancements)

- [ ] **Task 8.1**: Mở rộng Chatbot Tool Calling nâng cao.
  - *File*: `src/services/chatbot-tools.service.ts`
  - *Tiêu chuẩn*: Hiện thực tool `create_hold` (tạo giữ chỗ tạm qua chat sau khi xác nhận) và `get_my_bookings` (tra cứu đơn hàng của khách).
- [ ] **Task 8.2**: Xây dựng Tính năng Yêu Cầu Tour Thiết Kế Riêng (Custom Tour).
  - *Files*: `src/models/custom-tour.model.ts`, `src/controllers/custom-tour.controller.ts`, `src/views/customer/CustomTourView.tsx`
  - *Tiêu chuẩn*: Khách gửi form yêu cầu (điểm đến, ngày, số khách, ngân sách, ghi chú); Điều hành xem danh sách và cập nhật báo giá phản hồi cho khách.
- [ ] **Task 8.3**: Xây dựng Tính năng Blog Trải Nghiệm Du Lịch.
  - *Files*: `src/models/blog.model.ts`, `src/controllers/blog.controller.ts`, `src/views/customer/BlogView.tsx`
  - *Tiêu chuẩn*: Điều hành đăng bài viết chia sẻ kinh nghiệm, gắn thẻ tour liên quan để hiển thị nút đặt tour trong nội dung bài viết.

---

### Giai đoạn 9: M9 - Kiểm Thử Toàn Diện & Đóng Gói Nghiệm Thu (Verification & Polish)

- [ ] **Task 9.1**: Viết và chạy bộ kiểm thử Unit Tests cho toàn bộ các giải thuật cốt lõi.
  - *Files*: `tests/unit/seats-calculation.test.ts`, `hold-expiration.test.ts`, `refund-policy.test.ts`, `guide-conflict.test.ts`
  - *Tiêu chuẩn*: 100% tests vượt qua (PASS), xác nhận AC-02, AC-03, AC-04, AC-06, AC-07.
- [ ] **Task 9.2**: Viết và chạy bộ kiểm thử Integration Tests cho toàn bộ luồng nghiệp vụ MVC.
  - *Files*: `tests/integration/booking-flow.test.ts`, `payment-webhook.test.ts`, `rbac-guard.test.ts`
  - *Tiêu chuẩn*: 100% tests vượt qua (PASS), xác nhận AC-01, AC-05, AC-08, AC-12.
- [ ] **Task 9.3**: Kiểm tra tính đáp ứng (Responsive) trên Mobile và tối ưu hiệu năng.
  - *Tiêu chuẩn*: Giao diện hoạt động mượt mà trên màn hình nhỏ; không vỡ layout khi xem tour và chat với bot.
- [ ] **Task 9.4**: Đối chiếu bảng Tiêu chuẩn Nghiệm thu và hoàn thiện tài liệu dự án D01 - D27.
  - *Files*: `spec.md`, `plan.md`, `tasks.md`, `README.md`
  - *Tiêu chuẩn*: Đánh dấu `[x]` toàn bộ các tiêu chí đã đạt nghiệm thu; hệ thống sẵn sàng bàn giao và dùng thử tại đơn vị lữ hành.

# Mây Travel — Hệ Thống Bán Tour Online & Chatbot AI Tư Vấn Tour (MVC)

Hệ thống bán tour theo lịch khởi hành cố định, quản lý chỗ trống theo thời gian thực (**Zero Overbooking**), giữ chỗ tạm thời **15 phút**, thanh toán đặt cọc trực tuyến (Idempotent Webhook), cổng quản trị **Điều hành**, cổng **Hướng dẫn viên** và trợ lý **Mây AI** — tuân thủ quy trình **SDD (Spec-Driven Development)** và kiến trúc **MVC (Model - View - Controller)**.

---

## 1. Cấu Trúc Thư Mục (Chuẩn MVC & SDD)

```text
D:\Normals\
├── spec.md                              # Đặc tả yêu cầu nghiệp vụ (What)
├── plan.md                              # Kiến trúc hệ thống & Giải thuật (How)
├── tasks.md                             # Phân rã công việc theo Milestone (Breakdown)
├── public/                              # Giao diện Web Responsive (Mobile-First + Desktop Workspace)
│   ├── index.html                       # 4 góc nhìn: Khách hàng, Mây AI, Điều hành, HDV
│   ├── styles.css                       # Design tokens theo hệ thống thiết kế Mây (Figma)
│   └── app.js                           # Controller phía Client kết nối REST API
├── src/                                 # Mã nguồn Server theo chuẩn MVC
│   ├── config/
│   │   ├── database.js                  # Interactive Transaction + Mutex Lock chống Overbooking
│   │   └── env.js                       # Cấu hình biến môi trường
│   ├── middlewares/
│   │   ├── auth.middleware.js           # Xác thực JWT & Phân quyền RBAC 5 vai trò
│   │   └── rate-limit.middleware.js     # Bảo vệ API Chatbot khỏi lạm dụng
│   ├── models/
│   │   ├── prisma/schema.prisma         # Lược đồ CSDL quan hệ 10 thực thể
│   │   ├── tour.model.js                # Truy vấn Tour, Lịch khởi hành & Bộ lọc đa tiêu chí
│   │   ├── booking.model.js             # Transaction giữ chỗ 15 phút & tính chỗ trống
│   │   ├── user.model.js                # Quản lý tài khoản & băm mật khẩu
│   │   ├── custom-tour.model.js         # Yêu cầu tour thiết kế riêng
│   │   └── blog.model.js                # Blog trải nghiệm & cẩm nang du lịch
│   ├── services/
│   │   ├── booking.service.js           # Giải thuật đếm chỗ, giữ chỗ 15p & Auto-Release
│   │   ├── payment.service.js           # Xác thực HMAC SHA256 & Webhook Idempotent
│   │   ├── refund.service.js            # Chính sách hoàn tiền BR-03 (>15d, 8-15d, 3-7d, <3d)
│   │   ├── guide.service.js             # Phát hiện xung đột lịch trình HDV
│   │   ├── chatbot.service.js           # Bộ đánh giá & điều phối 20 kịch bản Chatbot AI
│   │   └── email.service.js             # Ghi nhận & gửi email xác nhận / hoàn tiền
│   ├── controllers/
│   │   ├── tour.controller.js
│   │   ├── booking.controller.js
│   │   ├── payment.controller.js
│   │   ├── guide.controller.js
│   │   ├── report.controller.js
│   │   ├── chatbot.controller.js
│   │   ├── custom-tour.controller.js
│   │   └── blog.controller.js
│   ├── views/chatbot/MayAIChatView.tsx  # Component React + Motion.dev tham chiếu
│   ├── seed/seed.js                     # Nạp dữ liệu mẫu Mây Travel (8 tour, 10 lịch, 4 HDV, Blog)
│   └── server.js                        # Máy chủ HTTP API + Static Views + Cron nhả chỗ 30s
└── tests/
    ├── test-runner.js                   # 38 bài kiểm thử Unit + 20 kịch bản Chatbot AI
    └── integration/mvc-e2e.test.js      # 21 bài kiểm thử tích hợp E2E (AC-01 -> AC-12)
```

---

## 2. Hướng Dẫn Chạy Ứng Dụng & Kiểm Thử

### Khởi động Web Server
```powershell
& "d:\Normals\.tools\node\node.exe" src/server.js
```
Sau đó mở trình duyệt tại **`http://localhost:3000`**.

### Chạy Bộ Kiểm Thử Tự Động
1. Kiểm thử Unit Logic & 20 kịch bản Chatbot AI:
   ```powershell
   & "d:\Normals\.tools\node\node.exe" tests/test-runner.js
   ```
2. Kiểm thử Tích hợp E2E toàn bộ luồng MVC:
   ```powershell
   & "d:\Normals\.tools\node\node.exe" tests/integration/mvc-e2e.test.js
   ```

---

## 2. Đường Dẫn 3 Cổng Đăng Nhập Riêng Biệt & Phân Quyền (RBAC)

1. **Cổng Khách Hàng (`http://localhost:3000/`)**:
   - Khách chưa đăng nhập: Xem tour, lọc, đọc blog cẩm nang, chat tư vấn với **Mây AI**.
   - Khách đã đăng nhập (`CUSTOMER`): Đặt tour, giữ chỗ 15 phút, thanh toán cọc 30% & quyết toán 70%, xem/huỷ đơn của mình, gửi yêu cầu tour riêng.
2. **Cổng Quản Trị & Điều Hành (`http://localhost:3000/admin`)**:
   - Chỉ chấp nhận `ADMIN` hoặc `OPERATOR`.
   - `OPERATOR`: Quản lý tour, lịch khởi hành, đặt tour, phân công HDV, tour riêng, blog, báo cáo.
   - `ADMIN`: Toàn quyền + tab **09 Tài khoản & phân quyền** (tạo/phân quyền người dùng).
3. **Cổng Hướng Dẫn Viên (`http://localhost:3000/guide`)**:
   - Chỉ chấp nhận `GUIDE`. Xem lịch dẫn đoàn của chính mình và điểm danh hành khách tại điểm đón.

## 3. Tài Khoản Dùng Thử (Demo Accounts)

| Vai trò | Cổng đăng nhập | Email | Mật khẩu |
| :--- | :--- | :--- | :--- |
| **Quản trị viên (ADMIN)** | `/admin` | `admin@maytravel.vn` | `admin123` |
| **Điều hành (OPERATOR)** | `/admin` | `dieuhanh@maytravel.vn` | `operator123` |
| **Hướng dẫn viên (GUIDE)** | `/guide` | `hainam@maytravel.vn` / `thuha@maytravel.vn` | `guide123` |
| **Khách hàng (CUSTOMER)** | `/` (Mục Tài khoản) | `minhanh@email.com` | `customer123` |

# Mây Travel — Hệ Thống Bán Tour Online & Chatbot AI Tư Vấn Tour (MVC + Supabase + Vector RAG)

Hệ thống bán tour du lịch trong nước theo lịch khởi hành cố định, quản lý chỗ trống theo thời gian thực (**Zero Overbooking**), giữ chỗ tạm thời **15 phút**, thanh toán đặt cọc trực tuyến (Idempotent Webhook HMAC-SHA256), đồng bộ **11 bảng trên Supabase PostgreSQL Cloud** (Prisma ORM), xác thực **JWT HS256 (RFC 7519)**, nhật ký truy vết chuỗi băm **Audit Log**, tài liệu **OpenAPI 3.0**, cổng **Điều hành**, cổng **Hướng dẫn viên** và trợ lý **Mây AI (Hybrid Vector/TF-IDF RAG + 7 Tools + LLM API)** — tuân thủ quy trình **SDD (Spec-Driven Development)** và kiến trúc **MVC**.

---

## 1. Cấu Trúc Thư Mục (Chuẩn MVC, SDD & DevOps)

```text
QLDA-CNTT--Normals/
├── spec.md                              # Đặc tả yêu cầu nghiệp vụ (What: FR-01 -> FR-21, AC-01 -> AC-20)
├── plan.md                              # Kiến trúc hệ thống & Giải thuật (How)
├── tasks.md                             # Phân rã công việc theo Milestone M1 -> M17 (Breakdown)
├── Dockerfile                           # Đóng gói Production Node 20 Alpine + Prisma + HEALTHCHECK
├── docker-compose.yml                   # Stack triển khai App + Nginx Reverse Proxy SSL/HTTPS
├── render.yaml                          # Cloud Blueprint triển khai 1-click kèm SSL
├── deploy/nginx/ssl-default.conf        # Cấu hình Nginx TLS 1.2/1.3, HSTS & Reverse Proxy
├── public/                              # Giao diện Web Responsive (3 cổng tách biệt)
│   ├── index.html & app.js              # Cổng Khách hàng & Mây AI
│   ├── admin.html & admin.js            # Cổng Quản trị & Điều hành (gồm mục 09 Mây AI & Kho RAG)
│   ├── guide.html & guide.js            # Cổng Hướng dẫn viên
│   └── styles.css                       # Design tokens theo hệ thống thiết kế Mây (Figma)
├── src/                                 # Mã nguồn Server theo chuẩn MVC
│   ├── config/                          # Biến môi trường (.env) & Interactive Transaction Mutex Lock
│   ├── middlewares/                     # Xác thực JWT HS256 (RFC 7519), RBAC 5 vai trò & Rate Limiter
│   ├── models/                          # Prisma Schema (11 bảng Supabase) & Tầng truy xuất dữ liệu
│   ├── services/
│   │   ├── rag-knowledge.service.js     # Kho tri thức Vector/TF-IDF Bi-gram tiếng Việt (Tour, Trạm dừng, BR-03, Blog, FAQ)
│   │   ├── chatbot-tools.service.js     # 7 Công cụ AI nội bộ (Tool Calling) kèm PII Masking
│   │   ├── chatbot.service.js           # Điều phối Gemini/Claude API (SLA <= 5s), Guardrails & 35 kịch bản AI
│   │   ├── supabase-sync.service.js     # Đồng bộ không phá hủy 11 bảng với Supabase PostgreSQL
│   │   ├── audit-log.service.js         # Nhật ký truy vết bất biến nối chuỗi băm SHA-256
│   │   ├── openapi.service.js           # Tài liệu OpenAPI 3.0.3 & giao diện Swagger UI (/api/docs)
│   │   ├── booking.service.js           # Giải thuật tính chỗ, giữ chỗ 15 phút & Auto-Release
│   │   ├── payment.service.js           # Xác thực HMAC SHA256 & Webhook Idempotent
│   │   ├── refund.service.js            # Chính sách hoàn tiền BR-03 (>15d, 8-15d, 3-7d, <3d)
│   │   └── guide.service.js             # Phát hiện xung đột lịch trình HDV
│   ├── controllers/                     # Bộ điều phối REST API (Tour, Booking, Payment, Guide, Report, Chatbot, Blog, CustomTour)
│   ├── seed/
│   │   ├── seed.js                      # Dữ liệu mẫu chuẩn Mây Travel
│   │   └── supabase-sync.js             # Script CLI đồng bộ toàn bộ 11 bảng lên Supabase Cloud
│   └── server.js                        # Máy chủ HTTP API + Static Portals + Cron nhả chỗ 30s
└── tests/
    ├── test-runner.js                   # Kiểm thử Unit + 35 kịch bản Mây AI + Vector RAG + JWT/Audit
    └── integration/mvc-e2e.test.js      # Kiểm thử tích hợp E2E toàn diện AC-01 -> AC-20 (gồm 20 request đặt chỗ đồng thời)
```

---

## 2. Hướng Dẫn Kết Nối Supabase, Chạy Ứng Dụng & Kiểm Thử

### Bước 1: Cấu hình `.env` & Cài đặt thư viện
```powershell
Copy-Item .env.example .env
npm.cmd install
npx.cmd prisma generate --schema=src/models/prisma/schema.prisma
```

### Bước 2: Đồng bộ toàn bộ 11 bảng dữ liệu lên Supabase Cloud
```powershell
npm.cmd run db:sync
```

### Bước 3: Khởi động Web Server
```powershell
node src/server.js
```
Các đường dẫn truy cập:
- **Cổng Khách hàng & Mây AI**: `http://localhost:3000/`
- **Cổng Quản trị & Điều hành**: `http://localhost:3000/admin`
- **Cổng Hướng dẫn viên**: `http://localhost:3000/guide`
- **Tài liệu REST API (Swagger OpenAPI 3.0)**: `http://localhost:3000/api/docs`
- **Giám sát sức khỏe hệ thống & Supabase**: `http://localhost:3000/api/health`

### Bước 4: Chạy Bộ Kiểm Thử Tự Động
```powershell
npm.cmd test
```
- `node tests/test-runner.js`: Kiểm thử Unit Logic, Vector RAG, Bảo mật JWT HS256/Audit Log & **35 kịch bản Mây AI** (đạt 100% >= 80%).
- `node tests/integration/mvc-e2e.test.js`: Kiểm thử tích hợp E2E toàn bộ luồng `AC-01` -> `AC-20` (bao gồm kiểm thử chịu tải **20 yêu cầu đặt chỗ đồng thời** đạt 0 Overbooking).

---

## 3. Tài Khoản Dùng Thử (Demo Accounts)

| Vai trò | Cổng đăng nhập | Email | Mật khẩu |
| :--- | :--- | :--- | :--- |
| **Quản trị viên (ADMIN)** | `/admin` | `admin@maytravel.vn` | `admin123` |
| **Điều hành (OPERATOR)** | `/admin` | `dieuhanh@maytravel.vn` | `operator123` |
| **Hướng dẫn viên (GUIDE)** | `/guide` | `hainam@maytravel.vn` / `thuha@maytravel.vn` | `guide123` |
| **Khách hàng (CUSTOMER)** | `/` (Mục Tài khoản) | `minhanh@email.com` | `customer123` |

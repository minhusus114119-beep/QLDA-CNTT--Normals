# TECHNICAL PLAN: Hệ Thống Bán Tour Online + Chatbot AI Tư Vấn Tour (Kiến Trúc MVC)

> **Câu hỏi cốt lõi**: Giải quyết toàn bộ các yêu cầu trong `spec.md` như **THẾ NÀO**? (How)  
> *Lưu ý: Mọi thiết kế tại đây tuân thủ nghiêm ngặt mô hình kiến trúc MVC (Model - View - Controller), bám sát các ràng buộc và tiêu chí nghiệm thu của `spec.md`.*

---

## 1. Công nghệ & Thư viện Lựa chọn (Tech Stack & Dependencies)

Theo đặc tả kỹ thuật tại Mục 9 của `spec.md` và định hướng xây dựng theo cấu trúc **MVC**:

| Tầng kiến trúc | Công nghệ lựa chọn | Lý do & Vai trò |
| :--- | :--- | :--- |
| **Ngôn ngữ nền tảng** | **TypeScript / Node.js** (LTS) | Đảm bảo tính chặt chẽ về mặt dữ liệu từ Model, Controller đến View; hạn chế tối đa lỗi runtime trong các tính toán tài chính và đặt chỗ. |
| **Mô hình kiến trúc** | **MVC Phân tầng (Layered MVC)** | Tách biệt rành mạch giữa Dữ liệu & Nghiệp vụ (`Models`), Giao diện hiển thị (`Views`), và Bộ điều phối yêu cầu (`Controllers`). |
| **Backend & Routing** | **Next.js Fullstack (App Router/API)** kết hợp mô hình MVC | Hỗ trợ Server-Side Rendering (SSR) cho SEO tour du lịch, đồng thời cung cấp tầng Controllers/Services bảo mật trên máy chủ cho Chatbot và Thanh toán. |
| **Cơ sở dữ liệu & ORM** | **PostgreSQL (Supabase / Neon)** + **Prisma ORM** | Cơ sở dữ liệu quan hệ mạnh mẽ, hỗ trợ Transaction có khóa dòng (`pessimistic locking / interactive transaction`) để giải quyết triệt để bài toán **Zero Overbooking**. |
| **Giao diện hiển thị (View)** | **React + Tailwind CSS + Lucide Icons** | Giao diện hiện đại, tối ưu chuẩn **Mobile-First**, tốc độ tải nhanh, dễ dàng xây dựng widget Chatbot nổi mượt mà. |
| **Xác thực & Phân quyền** | **NextAuth.js / JWT + bcryptjs** | Hỗ trợ xác thực phiên, kiểm soát truy cập theo vai trò (RBAC): `GUEST`, `CUSTOMER`, `GUIDE`, `OPERATOR`, `ADMIN`. |
| **Chatbot & AI Engine** | **Claude API / Gemini API (với Function Calling)** | Mô hình LLM mạnh mẽ hỗ trợ Tool Calling; thực thi ở Server-side để bảo mật tuyệt đối API Key. |
| **Cổng thanh toán** | **PayOS / VNPay Sandbox SDK** | Xử lý thanh toán cọc và quyết toán an toàn qua QR Code, xác thực chữ ký số HMAC SHA256 trên Webhook. |
| **Gửi Email thông báo** | **Resend / NodeMailer** | Gửi email xác nhận đặt tour, mã đặt chỗ và nhắc lịch khởi hành. |
| **Testing Framework** | **Vitest / Jest + Supertest** | Thực thi Unit Tests và Integration Tests nhanh chóng, ánh xạ trực tiếp từ các tiêu chí nghiệm thu AC-01 đến AC-12. |

---

## 2. Kiến trúc Hệ Thống & Cấu Trúc Thư Mục Chuẩn MVC

### 2.1. Sơ đồ Phân Tầng Kiến Trúc MVC

```mermaid
flowchart TD
    Client["Client (Trình duyệt Web Mobile/Desktop)"]
    
    subgraph ViewLayer ["TẦNG VIEW (src/views)"]
        UI_Customer["Giao diện Khách hàng (TourList, Detail, Checkout, MyBookings)"]
        UI_Operator["Giao diện Điều hành (Dashboard, CRUD Tour, Bookings, HDV)"]
        UI_Guide["Giao diện HDV (Lịch trình & Khách)"]
        UI_Chatbot["Widget Chatbot AI nổi góc phải"]
    end

    subgraph ControllerLayer ["TẦNG CONTROLLER (src/controllers & routes)"]
        TourCtrl["TourController"]
        BookingCtrl["BookingController"]
        PaymentCtrl["PaymentController"]
        GuideCtrl["GuideController"]
        ReportCtrl["ReportController"]
        ChatbotCtrl["ChatbotController"]
        WebhookCtrl["WebhookController (Idempotent)"]
    end

    subgraph ServiceLayer ["TẦNG SERVICE - Nghiệp vụ chuyên sâu (src/services)"]
        BookingSvc["BookingService (Giữ chỗ 15p, chống overbooking)"]
        PaymentSvc["PaymentService (PayOS/VNPay, chữ ký)"]
        RefundSvc["RefundService (Tính hoàn tiền theo mốc ngày)"]
        GuideSvc["GuideService (Kiểm tra xung đột lịch)"]
        ChatbotSvc["ChatbotService (Prompt, LLM Tool Calling Runner)"]
        CronSvc["CronService (Quét nhả chỗ quá hạn)"]
    end

    subgraph ModelLayer ["TẦNG MODEL (src/models & prisma)"]
        PrismaClient["Prisma Client & Transactions"]
        DB[(PostgreSQL Database)]
    end

    Client -->|Tương tác UI| ViewLayer
    ViewLayer -->|HTTP API Request / Form Submission| ControllerLayer
    ControllerLayer -->|Điều phối nghiệp vụ| ServiceLayer
    ServiceLayer -->|Truy vấn & Giao dịch Transaction| ModelLayer
    ModelLayer --> DB
```

### 2.2. Cấu Trúc Thư Mục Chi Tiết của Dự Án

```text
D:\Normals\
├── spec.md                     # Đặc tả yêu cầu nghiệp vụ (What)
├── plan.md                     # Kế hoạch kỹ thuật & Kiến trúc MVC (How)
├── tasks.md                    # Danh sách phân rã công việc (Breakdown)
├── tests/                      # Bộ kiểm thử tự động (Verify)
│   ├── unit/                   # Unit test logic nghiệp vụ
│   │   ├── seats-calculation.test.ts   # Test AC-02, AC-03
│   │   ├── hold-expiration.test.ts     # Test AC-04
│   │   ├── refund-policy.test.ts       # Test AC-06
│   │   └── guide-conflict.test.ts      # Test AC-07
│   ├── integration/            # Integration test luồng MVC
│   │   ├── booking-flow.test.ts        # Test AC-01, AC-05
│   │   ├── payment-webhook.test.ts     # Test Idempotency & Signature
│   │   └── rbac-guard.test.ts          # Test AC-12
│   └── chatbot/                # Bộ 20 test cases đánh giá Chatbot
│       └── chatbot-eval.test.ts        # Test AC-09, AC-10, AC-11
├── src/                        # Triển khai mã nguồn theo chuẩn MVC (Implement)
│   ├── config/                 # Cấu hình hệ thống & môi trường
│   │   ├── env.ts              # Validate biến môi trường (Zod)
│   │   └── database.ts         # Khởi tạo Prisma Client
│   ├── models/                 # [M] MODEL: Schemas, Data Access & Queries
│   │   ├── prisma/
│   │   │   └── schema.prisma   # Định nghĩa thực thể CSDL
│   │   ├── tour.model.ts       # Query Tour & Departure
│   │   ├── booking.model.ts    # Query Booking & Lock Seats
│   │   ├── payment.model.ts    # Query Payment & Transactions
│   │   ├── user.model.ts       # Query User & Guide
│   │   ├── custom-tour.model.ts# Query Yêu cầu tour riêng
│   │   └── blog.model.ts       # Query Blog Post
│   ├── views/                  # [V] VIEW: Thành phần giao diện người dùng
│   │   ├── components/         # UI dùng chung (Navbar, Footer, TourCard, SearchBar)
│   │   ├── customer/           # Trang Khách: Home, Danh sách tour, Chi tiết, Đặt chỗ, Đơn hàng
│   │   ├── operator/           # Trang Điều hành: Dashboard số liệu, Quản lý Tour, Booking, HDV
│   │   ├── guide/              # Trang HDV: Xem lịch được giao, xem danh sách khách
│   │   └── chatbot/            # Widget Chatbot nổi ở góc dưới bên phải màn hình
│   ├── controllers/            # [C] CONTROLLER: Tiếp nhận Request, Validate, Phản hồi
│   │   ├── tour.controller.ts        # GET /tours, GET /tours/:id, POST /tours
│   │   ├── booking.controller.ts     # POST /bookings/hold, GET /bookings/:id
│   │   ├── payment.controller.ts     # POST /payments/checkout, POST /payments/webhook
│   │   ├── guide.controller.ts       # GET /guides, POST /guides/assign
│   │   ├── report.controller.ts      # GET /reports/dashboard
│   │   ├── custom-tour.controller.ts # POST /custom-tours
│   │   └── chatbot.controller.ts     # POST /chatbot/message
│   ├── services/               # TẦNG DỊCH VỤ NGHIỆP VỤ (Hỗ trợ Controllers)
│   │   ├── booking.service.ts  # Logic giữ chỗ 15 phút & Transaction trừ chỗ
│   │   ├── payment.service.ts  # Tích hợp PayOS/VNPay & xác thực chữ ký Webhook
│   │   ├── refund.service.ts   # Giải thuật tính toán tiền hoàn theo BR-03
│   │   ├── guide.service.ts    # Giải thuật kiểm tra xung đột lịch trình HDV
│   │   ├── chatbot.service.ts  # Điều phối LLM, System Prompt & Tool Calling Runner
│   │   ├── email.service.ts    # Gửi mail thông báo đặt tour / hoàn tiền
│   │   └── cron.service.ts     # Tác vụ tự động quét và nhả các chỗ quá hạn 15 phút
│   ├── middlewares/            # Middlewares điều phối & an ninh
│   │   ├── auth.middleware.ts  # Kiểm tra Token JWT & Phân quyền RBAC
│   │   ├── validation.middleware.ts # Validate Request Body bằng Zod
│   │   ├── rate-limit.middleware.ts # Giới hạn tần suất gọi API / Chatbot
│   │   └── error.middleware.ts # Bắt lỗi tập trung (Global Exception Handler)
│   ├── utils/                  # Tiện ích chung (Date format, Currency, Crypto, Logger)
│   └── seed/                   # Dữ liệu mẫu (8-10 tour, 3-5 lịch/tour, HDV, booking mẫu)
│       └── seed.ts
├── package.json
└── tsconfig.json
```

---

## 3. Thiết Kế Mô Hình Dữ Liệu Chi Tiết (Data Models & Schemas)

Sử dụng Prisma Schema kết nối PostgreSQL với các thực thể đầy đủ:

```prisma
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

generator client {
  provider = "prisma-client-js"
}

enum Role {
  GUEST
  CUSTOMER
  GUIDE
  OPERATOR
  ADMIN
}

enum DepartureStatus {
  OPEN
  FULL
  CONFIRMED
  CANCELLED
  COMPLETED
}

enum BookingStatus {
  PENDING_HOLD
  DEPOSITED
  PAID_FULL
  HOLD_EXPIRED
  CANCELLED
  REFUNDED
}

enum PaymentType {
  DEPOSIT
  REMAINING
  REFUND
}

enum PaymentStatus {
  PENDING
  SUCCESS
  FAILED
}

model User {
  id            String    @id @default(uuid())
  email         String    @unique
  passwordHash  String
  fullName      String
  phone         String
  role          Role      @default(CUSTOMER)
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt

  bookings      Booking[]
  guideProfile  GuideProfile?
  blogPosts     BlogPost[]
  customTours   CustomTourRequest[]
}

model Tour {
  id              String        @id @default(uuid())
  name            String
  slug            String        @unique
  description     String        @db.Text
  destination     String
  durationDays    Int
  durationNights  Int
  basePrice       Int           // VND nguyên
  featuredImage   String
  galleryImages   String[]      @default([])
  itinerary       Json          // Mảng lịch trình từng ngày
  included        String[]      @default([])
  excluded        String[]      @default([])
  isActive        Boolean       @default(true)
  createdAt       DateTime      @default(now())
  updatedAt       DateTime      @updatedAt

  departures      Departure[]
  blogPosts       BlogPost[]
}

model Departure {
  id              String          @id @default(uuid())
  tourId          String
  tour            Tour            @relation(fields: [tourId], references: [id], onDelete: Cascade)
  departureDate   DateTime
  returnDate      DateTime
  adultPrice      Int             // VND nguyên
  childPrice      Int             // VND nguyên
  maxSeats        Int
  minSeats        Int             // Số khách tối thiểu để chạy
  bookingDeadline DateTime        // Hạn chốt tour
  status          DepartureStatus @default(OPEN)
  createdAt       DateTime        @default(now())
  updatedAt       DateTime        @updatedAt

  bookings        Booking[]
  assignments     GuideAssignment[]

  @@index([departureDate, status])
}

model Booking {
  id              String        @id @default(uuid())
  bookingCode     String        @unique // Ví dụ: BK-20261124-001
  userId          String?
  user            User?         @relation(fields: [userId], references: [id], onDelete: SetNull)
  departureId     String
  departure       Departure     @relation(fields: [departureId], references: [id], onDelete: Restrict)
  adultsCount     Int           @default(1)
  childrenCount   Int           @default(0)
  totalAmount     Int           // VND nguyên
  depositAmount   Int           // 30% tổng tiền
  remainingAmount Int           // 70% tổng tiền
  status          BookingStatus @default(PENDING_HOLD)
  holdExpiresAt   DateTime      // NOW() + 15 phút
  contactName     String
  contactPhone    String
  contactEmail    String
  notes           String?
  createdAt       DateTime      @default(now())
  updatedAt       DateTime      @updatedAt

  payments        Payment[]

  @@index([departureId, status])
  @@index([holdExpiresAt, status])
}

model Payment {
  id              String        @id @default(uuid())
  bookingId       String
  booking         Booking       @relation(fields: [bookingId], references: [id], onDelete: Cascade)
  transactionId   String        @unique // Mã từ cổng thanh toán đối soát
  paymentType     PaymentType   @default(DEPOSIT)
  gateway         String        // PAYOS, VNPAY, MOMO
  amount          Int           // VND nguyên
  status          PaymentStatus @default(PENDING)
  rawPayload      Json?
  createdAt       DateTime      @default(now())
}

model GuideProfile {
  id              String        @id @default(uuid())
  userId          String        @unique
  user            User          @relation(fields: [userId], references: [id], onDelete: Cascade)
  languages       String[]      @default(["Tiếng Việt"])
  bio             String?       @db.Text
  rating          Float         @default(5.0)

  assignments     GuideAssignment[]
}

model GuideAssignment {
  id              String        @id @default(uuid())
  guideId         String
  guide           GuideProfile  @relation(fields: [guideId], references: [id], onDelete: Cascade)
  departureId     String
  departure       Departure     @relation(fields: [departureId], references: [id], onDelete: Cascade)
  assignedAt      DateTime      @default(now())

  @@unique([guideId, departureId])
}

model CustomTourRequest {
  id              String        @id @default(uuid())
  userId          String?
  user            User?         @relation(fields: [userId], references: [id])
  destination     String
  estimatedDate   DateTime
  durationDays    Int
  guestsCount     Int
  budget          Int
  requirements    String        @db.Text
  contactName     String
  contactPhone    String
  contactEmail    String
  quotedPrice     Int?
  status          String        @default("NEW") // NEW, CONTACTED, QUOTED, ACCEPTED
  createdAt       DateTime      @default(now())
}

model BlogPost {
  id              String        @id @default(uuid())
  title           String
  slug            String        @unique
  summary         String        @db.Text
  content         String        @db.Text
  coverImage      String
  authorId        String
  author          User          @relation(fields: [authorId], references: [id])
  tourId          String?
  tour            Tour?         @relation(fields: [tourId], references: [id])
  tags            String[]      @default([])
  publishedAt     DateTime      @default(now())
}

model RefundPolicy {
  id                     String @id @default(uuid())
  minDaysBeforeDeparture Int
  maxDaysBeforeDeparture Int
  refundPercentage       Int    // 100, 70, 30, 0
  description            String
}
```

---

## 4. Thiết Kế Luồng Xử Lý & Giải Thuật Cốt Lõi (Core Algorithms & Workflows)

### 4.1. Giải Thuật 1: Kiểm Soát Đồng Thời & Chống Bán Vượt Chỗ (Zero Overbooking)
Để đảm bảo không bao giờ bán vượt chỗ, thao tác tạo giữ chỗ trong `BookingService` được bọc hoàn toàn trong **Prisma Interactive Transaction** kết hợp kiểm tra tức thời:

```mermaid
sequenceDiagram
    autonumber
    actor Guest as Khách Hàng
    participant Ctrl as BookingController
    participant Svc as BookingService
    participant Model as Prisma (DB Transaction)

    Guest->>Ctrl: POST /api/bookings/hold (departureId, guests, contact)
    Ctrl->>Ctrl: Validate đầu vào (Zod Schema)
    Ctrl->>Svc: createHoldBooking(data)
    
    Svc->>Model: Bắt đầu prisma.$transaction()
    Model->>Model: Lấy maxSeats của Departure
    Model->>Model: Tính tổng chỗ đã chiếm = SUM(seats của PENDING_HOLD [chưa hết hạn] + DEPOSITED + PAID_FULL)
    
    alt Số chỗ còn lại < Số chỗ yêu cầu
        Model-->>Svc: Ném lỗi INSUFFICIENT_SEATS
        Svc-->>Ctrl: Rollback Transaction & Báo lỗi 409 Conflict
        Ctrl-->>Guest: Phản hồi "Rất tiếc, chuyến đi chỉ còn X chỗ trống"
    else Số chỗ còn lại >= Số chỗ yêu cầu
        Model->>Model: INSERT Booking (status: PENDING_HOLD, holdExpiresAt: NOW() + 15m)
        Model-->>Svc: Commit Transaction thành công
        Svc-->>Ctrl: Trả về bookingCode, depositAmount, checkoutUrl
        Ctrl-->>Guest: Phản hồi 201 Created & Kích hoạt đồng hồ đếm ngược 15:00
    end
```

### 4.2. Giải Thuật 2: Vòng Đời Giữ Chỗ & Tự Động Nhả Chỗ Quá Hạn (Hold Expiration)
Hệ thống sử dụng cơ chế **Phòng vệ Kép (Dual-layer Auto-Release)**:
1. **Lớp 1 - Lazy Evaluation (Truy vấn theo thời gian thực)**:
   - Trong mọi truy vấn tính số chỗ khả dụng, điều kiện đếm chỗ chỉ tính các booking `PENDING_HOLD` có `holdExpiresAt > NOW()`.
   - Các đơn quá 15 phút lập tức bị loại khỏi danh sách chiếm chỗ, không bao giờ ảnh hưởng đến khách mới.
2. **Lớp 2 - Background Cleanup (Dịch vụ quét nền định kỳ)**:
   - `CronService` chạy mỗi 60 giây quét:
     ```sql
     UPDATE "Booking" 
     SET "status" = 'HOLD_EXPIRED' 
     WHERE "status" = 'PENDING_HOLD' AND "holdExpiresAt" <= NOW();
     ```

### 4.3. Giải Thuật 3: Tính Toán Tiền Hoàn Khi Hủy Tour (Refund Engine)
Hàm tính toán trong `RefundService`:

```typescript
export function calculateRefund(
  departureDate: Date,
  cancellationDate: Date,
  totalPaidAmount: number,
  isCancelledByOperator: boolean,
  gatewayFee: number = 0
): { refundAmount: number; refundPercentage: number; reason: string } {
  // 1. Trường hợp công ty hủy do không đủ khách tối thiểu
  if (isCancelledByOperator) {
    return {
      refundAmount: totalPaidAmount,
      refundPercentage: 100,
      reason: "Công ty hủy do không đủ số khách tối thiểu để khởi hành"
    };
  }

  // 2. Tính số ngày trước ngày khởi hành
  const diffTime = departureDate.getTime() - cancellationDate.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  if (diffDays > 15) {
    return {
      refundAmount: Math.max(0, totalPaidAmount - gatewayFee),
      refundPercentage: 100,
      reason: "Hủy trước trên 15 ngày: Hoàn 100% trừ phí cổng thanh toán"
    };
  } else if (diffDays >= 8 && diffDays <= 15) {
    return {
      refundAmount: Math.round(totalPaidAmount * 0.7),
      refundPercentage: 70,
      reason: "Hủy từ 8 đến 15 ngày trước ngày đi: Hoàn 70%"
    };
  } else if (diffDays >= 3 && diffDays <= 7) {
    return {
      refundAmount: Math.round(totalPaidAmount * 0.3),
      refundPercentage: 30,
      reason: "Hủy từ 3 đến 7 ngày trước ngày đi: Hoàn 30%"
    };
  } else {
    return {
      refundAmount: 0,
      refundPercentage: 0,
      reason: "Hủy dưới 3 ngày hoặc không đến: Không hoàn lại tiền"
    };
  }
}
```

### 4.4. Giải Thuật 4: Phát Hiện Xung Đột Trùng Lịch Hướng Dẫn Viên (Conflict Detection)
Trước khi gán HDV vào lịch khởi hành mới trong `GuideService`:
- Truy vấn tất cả các `Departure` mà HDV đã được phân công có trạng thái chưa hoàn thành (`OPEN`, `CONFIRMED`).
- Điều kiện kiểm tra trùng khoảng thời gian giữa `[D_new, R_new]` và `[D_existing, R_existing]`:
  $$\text{IsOverlap} = \max(D_{\text{new}}, D_{\text{existing}}) \le \min(R_{\text{new}}, R_{\text{existing}})$$
- Nếu `IsOverlap === true`, trả về mã lỗi `GUIDE_SCHEDULE_CONFLICT` kèm chi tiết tên tour và ngày bị trùng để Điều hành viên lựa chọn nhân sự khác.

### 4.5. Kiến Trúc Chatbot AI & Tool Calling Runner
Quy trình điều phối tại `ChatbotService`:

```mermaid
sequenceDiagram
    autonumber
    actor Customer as Khách Hàng
    participant ChatCtrl as ChatbotController
    participant ChatSvc as ChatbotService
    participant LLM as Claude / Gemini API
    participant InternalAPI as Internal Services (Tour/Booking)

    Customer->>ChatCtrl: Gửi câu hỏi ("Tìm tour Đà Lạt tháng 12 dưới 4tr")
    ChatCtrl->>ChatSvc: processMessage(sessionId, message)
    ChatSvc->>ChatSvc: Chuẩn bị System Prompt & Danh sách Tool Schemas
    ChatSvc->>LLM: Gọi LLM kèm Lịch sử hội thoại + 7 Tools
    
    alt LLM yêu cầu gọi Tool (search_tours)
        LLM-->>ChatSvc: ToolCall: search_tours({destination: "Đà Lạt", budget_max: 4000000})
        ChatSvc->>InternalAPI: search_tours(...)
        InternalAPI-->>ChatSvc: Trả về kết quả thực tế từ CSDL
        ChatSvc->>LLM: Gửi ToolResult về cho LLM
        LLM-->>ChatSvc: Phản hồi văn bản gợi ý tour chính xác
    else LLM phản hồi trực tiếp
        LLM-->>ChatSvc: Phản hồi văn bản (hoặc đặt câu hỏi làm rõ)
    end

    ChatSvc-->>ChatCtrl: Nội dung trả lời cuối cùng
    ChatCtrl-->>Customer: Hiển thị tin nhắn và thẻ gợi ý tour trên giao diện View
```

### 4.6. Luồng Trang "Đơn của tôi", Vé Điện Tử & Quy Trình Hậu Đặt Chỗ (My Orders MVC Flow)
- **Model (`src/models/booking.model.js`)**:
  - Hàm `enrichBooking(booking)`: Tự động kiểm tra hết hạn giữ chỗ (`isHoldExpired`) khi đọc dữ liệu (Lazy Expiration), gắn kèm `departure`, `tour`, `payments`, `guide` (từ `guideAssignments` + `guides`) và `refundPreview` (gọi `calculateRefund` trên số tiền thực đã thanh toán).
  - Sắp xếp danh sách đơn theo `createdAt` giảm dần (mới nhất lên đầu).
- **Controller (`src/controllers/booking.controller.js`)**:
  - `detail`: Kiểm tra quyền sở hữu khi `req.user.role === 'CUSTOMER'` (`booking.userId === req.user.id` hoặc trùng `contactEmail`), trả về `403 FORBIDDEN` nếu truy cập đơn của khách khác.
  - `cancel`: Ngăn hủy đơn đã ở trạng thái `CANCELLED` / `REFUNDED` / `HOLD_EXPIRED`; tính hoàn tiền dựa trên số tiền thực đã nộp (`PAID_FULL` -> `totalAmount`, `DEPOSITED` -> `depositAmount`, `PENDING_HOLD` -> `0`).
- **View (`public/app.js`)**:
  - Màn `orders`: 3 tab (`Sắp đi`, `Chờ thanh toán`, `Đã huỷ / Hết hạn`), ô tìm kiếm nhanh theo mã đơn/tên tour, bộ đếm ngược live cho đơn `PENDING_HOLD`, nút tiếp tục thanh toán cọc (`PENDING_HOLD`) hoặc thanh toán phần còn lại 70% (`DEPOSITED`), nút xem chi tiết & vé điện tử.
  - Màn `order_detail`: Vé điện tử với mã QR kiểm tra, thông tin tour & lịch trình ngày đi–về, điểm đón, hướng dẫn viên phụ trách (tên + SĐT), lịch sử giao dịch, tiến độ thanh toán và modal hủy đơn hiển thị trước tỷ lệ & số tiền hoàn theo BR-03.

### 4.7. Thiết Kế Chi Tiết Vé Tour Xe, Cấp Số Ghế, Thông Báo & Bản Đồ Trạm Dừng Chân
- **Dữ liệu tuyến xe & trạm dừng chân (`src/seed/seed.js`)**:
  - Mỗi `Departure` lưu thêm thông tin vận chuyển: `vehicleName` (tên chuyến xe), `vehicleCode` (mã hiệu chuyến xe / biển số), `stationName` (tên bến xe đón), `dropoffStation` (bến xe trả), `departureTime` (giờ xuất phát), `estimatedArrivalTime` (giờ dự kiến đến).
  - Mỗi `Tour` lưu `routeMap`: `{ origin: { name, lat, lng }, destination: { name, lat, lng }, polyline: [[lat, lng], ...], stops: [{ id, name, shortName, lat, lng, stopTime, durationMinutes, history, specialties, bestSellers }] }`, bao gồm tuyến **TP. Hồ Chí Minh → Nha Trang** với **Trạm dừng chân Bò Sữa Long Thành**, Trạm Cao tốc Phan Thiết, Trạm Cam Ranh.
- **Cấp số ghế tự động & Thông báo (`src/models/booking.model.js`, `src/controllers/booking.controller.js`, `src/controllers/payment.controller.js`, `src/server.js`)**:
  - Khi tạo booking (`createHoldBooking`), `allocateSeatNumbers` quét danh sách ghế đang chiếm trên `departureId` (các đơn `PENDING_HOLD` còn hạn, `DEPOSITED`, `PAID_FULL`) và cấp các ghế liên tiếp còn trống (`A01`, `A02`,...).
  - Lưu mảng `db.data.notifications` (và mô hình hóa bằng bảng `Notification` trong `src/models/prisma/schema.prisma`) khi giữ chỗ (`BOOKING_HOLD`), thanh toán đặt cọc (`BOOKING_DEPOSITED`), thanh toán đủ (`BOOKING_PAID_FULL`) hoặc huỷ đơn (`BOOKING_CANCELLED`).
  - Cung cấp `GET /api/notifications` (cùng trường `notifications` trong `GET /api/bookings`) và `POST /api/notifications/read` cho cả `CUSTOMER` (xem thông báo của mình) lẫn `OPERATOR`/`ADMIN` (xem toàn bộ thông báo đặt vé của khách tại `/admin`).
- **Giao diện Thông báo & Đăng nhập nhanh (`public/app.js`, `public/admin.html`, `public/admin.js`)**:
  - Trong "Đơn của tôi": cập nhật huy hiệu ngay khi giữ chỗ/cọc/huỷ và cho phép mở rộng xem toàn bộ lịch sử thông báo đã lưu.
  - Trong `/admin`: nút `Thông báo` trên thanh trên cùng mở hộp thoại danh sách thông báo đăng ký vé tour của khách, có nút chuyển nhanh sang đơn và đánh dấu đã đọc.
- **Bản đồ tương tác ở Frontend (`public/index.html`, `public/app.js`)**:
  - Trong màn `order_detail`, đặt 2 tab cạnh nhau: `Chi tiết vé` và `Lịch trình & Bản đồ`.
  - Sử dụng Leaflet.js kết hợp lớp bản đồ đường bộ Google Maps (`mt1.google.com/vt/lyrs=m`) — kèm cơ chế fallback sang OpenStreetMap và bản đồ vector SVG tương tác (có nút `+`/`-` zoom và bấm trực tiếp biểu tượng trạm) nếu không tải được tile ngoài — vẽ tuyến đường hành trình, marker xuất phát/đích và các biểu tượng trạm dừng chân bấm được để xem **lịch sử hình thành**, **đặc sản** và **mặt hàng bán chạy**.

### 4.8. Hồ Sơ Người Dùng, Ẩn Liên Kết Quản Lý & Đồng Bộ Supabase
- **Mở rộng `User` trong `src/models/prisma/schema.prisma`**: Bổ sung `avatarUrl` (`TEXT`), `address`, `dateOfBirth`, `gender`, `guideId`.
- **Tầng Model (`src/models/user.model.js`)**: Đồng bộ `User` hai chiều với Supabase PostgreSQL qua `@prisma/client` khi có kết nối Supabase (kèm cơ chế an toàn khi chạy kiểm thử offline).
- **API (`src/server.js`)**:
  - `GET /api/auth/me`: Lấy đầy đủ thông tin hồ sơ mới nhất của người dùng đang đăng nhập.
  - `PATCH /api/auth/profile`: Cho phép người dùng đang đăng nhập cập nhật `fullName`, `phone`, `address`, `dateOfBirth`, `gender`, `avatarUrl`.
  - `PATCH /api/users/:id`: Chỉ `ADMIN` được phép chỉnh sửa thông tin người dùng (`fullName`, `email`, `phone`, `address`, `dateOfBirth`, `gender`, `avatarUrl`, `role`, `password`).
- **Tầng View (`public/index.html`, `public/app.js`, `public/admin.js`)**:
  - Xóa/ẩn các liên kết `Cổng nội bộ` / `Cổng Điều hành / Admin` / `Cổng Hướng dẫn viên` khỏi giao diện khách hàng.
  - Màn `Tài khoản của tôi` hiển thị ảnh đại diện, thông tin cá nhân và form chỉnh sửa (hỗ trợ chọn ảnh từ thiết bị tự động nén kích thước nhỏ bằng Canvas hoặc dán URL ảnh).
  - Bảng tài khoản ở `/admin` hiển thị ảnh đại diện, thông tin cá nhân và nút `Chỉnh sửa` mở modal cập nhật.

### 4.9. Sơ Đồ Chọn Ghế Trực Quan & Phân Loại Xe (`TOUR_BUS` vs `COACH_SLEEPER`)
- **Backend (`src/models/booking.model.js`, `src/controllers/booking.controller.js`, `src/controllers/payment.controller.js`, `src/server.js`)**:
  - `GET /api/departures/:id/seats?vehicle_type=...`: Trả về cấu trúc sơ đồ ghế theo loại xe (`TOUR_BUS`: 1 tầng ghế ngồi; `COACH_SLEEPER`: 2 tầng giường nằm `A01..` và `B01..`), danh sách ghế đã có người đặt (`occupiedSeats`) và snapshot thông tin xe.
  - `createHoldBooking`: Nhận `selected_seats` và `vehicle_type`, kiểm tra trong giao dịch Mutex Lock không cho phép đặt ghế đã bị chiếm (`SEAT_ALREADY_TAKEN` 409), lưu `vehicleType`, `vehicleTypeLabel`, `vehicleInfo` vào `Booking`, và chèn đầy đủ thông tin xe vào tất cả thông báo đặt/cọc/huỷ vé.
- **Frontend (`public/app.js`)**:
  - Form `Thông tin đặt chỗ` (`booking_info`) bổ sung bộ chọn loại xe (`Xe du lịch` vs `Xe khách`) và sơ đồ ghế tương tác (ghế đã đặt tô đỏ `disabled`, ghế đang chọn tô xanh).
  - Màn `Chi tiết đơn` (`order_detail`): với `Xe du lịch`, tab bản đồ chỉ vẽ tuyến thẳng từ điểm đi đến điểm kết thúc kèm thời gian dự kiến đến (ẩn hoàn toàn danh sách/marker trạm dừng); với `Xe khách`, giữ nguyên đầy đủ trạm dừng chân.

### 4.10. Bản Đồ Tuyến Cố Định, Vị Trí Khách (Geolocation) & Chặng Giao Thông 3 Màu
- **Dữ liệu tuyến đường (`src/seed/seed.js`)**:
  - Bổ sung `isFixedRoute: true` và mảng `trafficSegments` (`{ id, name, status: 'CLEAR' | 'MODERATE' | 'JAM', speedKmh, delayMinutes, coords }`) vào `routeMap` của từng tour.
- **Bản đồ (`public/app.js`)**:
  - Dùng Leaflet + OpenStreetMap (miễn phí, không cần API key Google Maps, khắc phục lỗi tile xám bằng `invalidateSize()`).
  - Hỗ trợ `navigator.geolocation` hiển thị marker **Vị trí của bạn** cùng **Điểm đến kết thúc**, vẽ các đoạn `trafficSegments` cố định theo 3 màu (`#16A34A` xanh, `#F59E0B` vàng, `#EF4444` đỏ) trên cả Leaflet và SVG fallback.

### 4.11. Kiến Trúc AI LLM API-First (8 Tools Function Calling), Tự Động Tìm Chuyến Xe Tốt Nhất & Kho Vector RAG (`TOUR-5`, `TOUR-9`)
- **`src/services/llm-client.service.js`**: Động cơ gọi AI LLM API thực thụ (hỗ trợ Gemini API, Groq/OpenAI API, Claude API) với vòng lặp Function Calling tối đa 3 lượt/tin nhắn và lưu trữ lịch sử đoạn chat nhiều lượt theo `session_id`.
- **`src/services/trip-optimizer.service.js`**: Giải thuật chấm điểm thang 100 tự động tìm và xếp hạng những chuyến xe tốt nhất (`GET /api/trips/best` & Tool `find_best_vehicle_trips`) kết hợp tự động chọn cụm ghế đẹp liền kề còn trống trên sơ đồ xe.
- **`src/services/rag-knowledge.service.js` & `src/services/chatbot-tools.service.js`**: Kho Vector TF-IDF Bi-gram tiếng Việt (41+ chunks) và 8 công cụ nội bộ có PII Masking.
- **`src/controllers/chatbot.controller.js` & `public/app.js` / `public/admin.js`**: Ưu tiên chạy `LIVE_LLM_API` khi có khóa API, hiển thị thẻ đề xuất Chuyến xe tốt nhất ngay trong khung chat AI (1 chạm mở form giữ ghế đã tích sẵn ghế đẹp) và hỗ trợ kích hoạt nhanh API Key trên `/admin`.

### 4.12. Bảo Mật JWT HS256 (RFC 7519), Nhật Ký Truy Vết Chuỗi Băm & Tài Liệu OpenAPI 3.0
- **`src/middlewares/auth.middleware.js`**: Ký và xác thực JWT `header.payload.signature` bằng HMAC-SHA256 (`JWT_SECRET`) với so sánh hằng thời gian `crypto.timingSafeEqual` và kiểm tra hạn `exp`.
- **`src/services/audit-log.service.js`**: Ghi nhật ký thao tác hệ thống theo chuỗi băm liên kết SHA-256 (`prevHash` → `entryHash`) kèm `verifyIntegrity()` và `maskPII()`.
- **`src/services/openapi.service.js`**: Xuất đặc tả OpenAPI 3.0.3 tại `GET /api/openapi.json` và giao diện Swagger UI tương tác tại `GET /api/docs`.

### 4.13. Đồng Bộ Toàn Diện 11 Bảng Supabase Cloud & Hạ Tầng DevOps / SSL (`TOUR-12`)
- **`src/services/supabase-sync.service.js` & `src/seed/supabase-sync.js`**: Đồng bộ không phá hủy (non-destructive upsert) toàn bộ 11 thực thể Prisma (`User`, `Tour`, `Departure`, `Booking`, `Payment`, `Notification`, `GuideProfile`, `GuideAssignment`, `CustomTourRequest`, `BlogPost`, `RefundPolicy`) lên Supabase PostgreSQL Cloud, đồng thời tự động write-through khi phát sinh giao dịch mới.
- **DevOps & Cloud**: Cung cấp `Dockerfile` (Node 20 Alpine + Prisma + `HEALTHCHECK /api/health`), `docker-compose.yml`, cấu hình Nginx Reverse Proxy SSL/TLS 1.2 & 1.3 (`deploy/nginx/ssl-default.conf`) và `render.yaml`.

---

## 5. Quản Lý Lỗi & Xử Lý Trường Hợp Biên (Error Handling & Edge Cases)

### 5.1. Hệ Thống Mã Lỗi Chuẩn Hóa (Standard Error Codes)
Tất cả các lỗi nghiệp vụ được xử lý qua lớp `AppError`:
- `VALIDATION_FAILED` (400): Dữ liệu nhập sai định dạng hoặc thiếu trường bắt buộc.
- `UNAUTHORIZED` (401): Chưa đăng nhập hoặc phiên làm việc hết hạn.
- `FORBIDDEN` (403): Không đủ quyền truy cập (ví dụ: Khách thường cố gọi API của Điều hành).
- `NOT_FOUND` (404): Không tìm thấy Tour, Lịch khởi hành hoặc Đơn đặt tour.
- `INSUFFICIENT_SEATS` (409): Số chỗ trống không đủ đáp ứng yêu cầu.
- `HOLD_EXPIRED` (410): Đơn giữ chỗ đã quá 15 phút.
- `IDEMPOTENT_TRANSACTION_EXISTS` (200/409): Giao dịch webhook đã được ghi nhận trước đó.
- `LLM_SERVICE_UNAVAILABLE` (503): Dịch vụ AI tạm thời gián đoạn, chuyển sang chế độ dự phòng.

### 5.2. Xử Lý Webhook Thanh Toán An Toàn & Idempotent
1. **Kiểm tra chữ ký số (Signature Verification)**:
   - Tính toán HMAC SHA256 trên nội dung payload nhận được bằng `WEBHOOK_SECRET`.
   - Nếu không khớp chữ ký, từ chối ngay với mã lỗi 403 Forbidden để ngăn chặn giả mạo thanh toán.
2. **Nguyên tắc Idempotency**:
   - Sử dụng trường `transactionId` duy nhất trong bảng `Payment`.
   - Nếu `transactionId` đã tồn tại và có trạng thái `SUCCESS`, bỏ qua và trả về phản hồi 200 OK ngay lập tức, không cập nhật lại trạng thái booking hay cộng tiền trùng lặp.
3. **Thanh toán muộn khi giữ chỗ đã hết hạn**:
   - Nếu Webhook báo thành công nhưng Booking đã chuyển `HOLD_EXPIRED`:
     - Kiểm tra lại số chỗ trống của `Departure` ở thời điểm hiện tại.
     - Nếu còn đủ chỗ: Kích hoạt lại và chuyển sang `DEPOSITED`.
     - Nếu đã hết chỗ: Tự động tạo bản ghi `REFUND` và gửi email thông báo sự cố kèm xin lỗi khách hàng.

---

## 6. Chiến Lược Kiểm Thử (Testing Strategy)

Ánh xạ chi tiết giữa Tiêu chuẩn nghiệm thu trong `spec.md` và các bài kiểm tra tự động:

| Tiêu chuẩn nghiệm thu | File kiểm thử | Phương pháp kiểm thử |
| :--- | :--- | :--- |
| **AC-01 (Tìm kiếm & Hiển thị Tour)** | `tests/integration/tour-search.test.ts` | Gửi request tìm kiếm theo điểm đến, lọc khoảng giá và số ngày; kiểm tra kết quả trả về đúng dữ liệu mẫu. |
| **AC-02 (Tính Toán Chỗ Trống)** | `tests/unit/seats-calculation.test.ts` | Khởi tạo lịch 20 chỗ, tạo 2 booking đã cọc (6 chỗ) và 1 booking giữ chỗ hợp lệ (2 chỗ); xác nhận số chỗ còn lại chính xác là 12. |
| **AC-03 (Chống Bán Vượt Chỗ - Zero Overbooking)** | `tests/unit/zero-overbooking.test.ts` | Giả lập 2 yêu cầu đặt đồng thời 5 chỗ trên một chuyến đi chỉ còn 6 chỗ trống; kiểm tra chính xác 1 request thành công và 1 request thất bại với mã `INSUFFICIENT_SEATS`. |
| **AC-04 (Giữ Chỗ Tạm Thời 15 Phút & Auto-Release)** | `tests/unit/hold-expiration.test.ts` | Tạo booking giữ chỗ, tua nhanh thời gian thêm 16 phút; kiểm tra trạng thái chuyển thành `HOLD_EXPIRED` và số chỗ được nhả lại. |
| **AC-05 (Thanh Toán Cọc & Idempotent Webhook)** | `tests/integration/payment-webhook.test.ts` | Gửi payload webhook hợp lệ; kiểm tra trạng thái chuyển `DEPOSITED`. Gửi lại payload trùng lặp; kiểm tra không bị nhân đôi giao dịch. |
| **AC-06 (Tính Toán Hoàn Tiền)** | `tests/unit/refund-policy.test.ts` | Kiểm thử 4 mốc thời gian (>15 ngày, 8-15 ngày, 3-7 ngày, <3 ngày) và trường hợp công ty hủy; đối chiếu số tiền hoàn chính xác theo BR-03. |
| **AC-07 (Cảnh Báo Trùng Lịch HDV)** | `tests/unit/guide-conflict.test.ts` | Phân công HDV vào chuyến đi trùng ngày; kiểm tra hàm ném lỗi `GUIDE_SCHEDULE_CONFLICT`. |
| **AC-08 (Cảnh Báo Tour Không Đủ Khách)** | `tests/integration/report.test.ts` | Tạo tour sắp đến `bookingDeadline` với số chỗ đã cọc < `minSeats`; kiểm tra API dashboard trả về trong danh sách cảnh báo. |
| **AC-09, AC-10, AC-11 (Đánh Giá Chatbot)** | `tests/chatbot/chatbot-eval.test.ts` | Chạy bộ 20 kịch bản kiểm thử; kiểm tra việc gọi tool `search_tours`, `create_hold`, và phản hồi từ chối ngoài lĩnh vực du lịch; tỷ lệ đạt yêu cầu >= 80%. |
| **AC-12 (Phân Quyền Truy Cập RBAC)** | `tests/integration/rbac-guard.test.ts` | Dùng token `CUSTOMER` gọi các API của `OPERATOR` hoặc `ADMIN`; xác nhận nhận lỗi 403 Forbidden. |
| **AC-13 (Trang Đơn Của Tôi & Vé Điện Tử)** | `tests/integration/mvc-e2e.test.js` | Kiểm tra `GET /api/bookings` và `GET /api/bookings/:id` trả về đủ `guide`, `payments`, `refundPreview`, chặn 403 chéo tài khoản, thanh toán tiếp/hủy đơn và xác minh UI `order_detail`. |
| **AC-14 (Vé Tour Xe, Thông Báo & Bản Đồ Trạm Dừng Chân)** | `tests/integration/mvc-e2e.test.js` | Kiểm tra cấp số ghế không trùng, tạo thông báo đặt vé và đánh dấu đã đọc, dữ liệu chuyến xe/bến xe/giờ đi–đến, và tuyến TP.HCM → Nha Trang với Trạm Bò Long Thành (lịch sử, đặc sản, mặt hàng bán chạy) cùng UI bản đồ zoom/trạm. |

---

## 7. Kế Hoạch Triển Khai Theo Milestone (Roadmap)

Kế hoạch này là cơ sở để chuyển giao sang `tasks.md`:
- **M1 - Nền tảng & CSDL**: Thiết lập cấu trúc thư mục MVC, Prisma schema, Docker/Supabase PostgreSQL, seed 8-10 tour mẫu, cấu hình biến môi trường.
- **M2 - Tour & Lịch Khởi Hành**: Xây dựng Model, Controller và View cho danh sách tour, trang chi tiết và bộ lọc nâng cao.
- **M3 - Đặt Chỗ & Chống Bán Vượt**: Xây dựng `BookingModel`, `BookingService` (Interactive Transaction chống overbooking) và View đặt chỗ đếm ngược 15 phút.
- **M4 - Thanh Toán Đặt Cọc & Webhook**: Tích hợp PayOS/VNPay sandbox, xử lý webhook idempotent, cập nhật trạng thái đơn và gửi email xác nhận.
- **M5 - Quản Lý Điều Hành & HDV**: Xây dựng Controllers và Views cho Quản trị viên & Điều hành: duyệt đơn, phân công HDV, cảnh báo trùng lịch, tính hoàn tiền.
- **M6 - Báo Cáo & Thống Kê**: Xây dựng Dashboard số liệu, tỷ lệ lấp đầy, doanh thu và cảnh báo nguy cơ hủy tour.
- **M7 - Chatbot AI Tư Vấn (Core)**: Triển khai `ChatbotService` với Tool Calling (`search_tours`), xây dựng giao diện widget chat góc phải, chạy bộ 20 test cases.
- **M8 - Mức Tốt (Should Have)**: Mở rộng Chatbot tool calling (`create_hold`, `get_my_bookings`), tính năng Yêu cầu tour riêng và Blog trải nghiệm.
- **M9 - Kiểm Thử Toàn Diện & Đóng Gói Bàn Giao**: Chạy toàn bộ test suites AC-01 đến AC-12, tối ưu hiệu năng mobile, chuẩn bị tài liệu dự án D01-D27.

# Hướng dẫn & Danh mục Bộ Kiểm Thử (Testing Suites)

Thư mục này chứa toàn bộ test suites được thiết kế bám sát theo các Tiêu chuẩn nghiệm thu (`AC-01` đến `AC-12`) trong [spec.md](file:///d:/Normals/spec.md) và kiến trúc MVC trong [plan.md](file:///d:/Normals/plan.md).

---

## 1. Phân loại & Ánh xạ Tiêu Chuẩn Nghiệm Thu

| File kiểm thử | Tiêu chuẩn nghiệm thu | Mục tiêu kiểm thử |
| :--- | :--- | :--- |
| `tests/unit/seats-calculation.test.ts` | **AC-02** | Tính toán số chỗ trống theo thời gian thực; loại trừ booking hết hạn 15 phút. |
| `tests/unit/zero-overbooking.test.ts` | **AC-03** | Cơ chế phòng vệ chống bán vượt chỗ; xử lý tranh chấp giao dịch đồng thời. |
| `tests/unit/hold-expiration.test.ts` | **AC-04** | Vòng đời giữ chỗ tạm thời 15 phút & cơ chế tự động nhả chỗ (`HOLD_EXPIRED`). |
| `tests/unit/refund-policy.test.ts` | **AC-06** | Tính toán chính xác tiền hoàn theo 4 mốc ngày hủy và khi công ty hủy đoàn. |
| `tests/unit/guide-conflict.test.ts` | **AC-07** | Phát hiện xung đột lịch trình khi phân công hướng dẫn viên trùng ngày. |
| `tests/integration/payment-webhook.test.ts` | **AC-05** | Xác thực chữ ký HMAC SHA256 Webhook và cơ chế Idempotent chống trùng lặp. |
| `tests/integration/mvc-e2e.test.js` | **AC-01 -> AC-12** | Kiểm thử E2E toàn bộ ứng dụng MVC (Views tĩnh, Mây AI nhiều lượt, Đặt chỗ, Thanh toán, HDV Check-in, Blog, Tour riêng, Báo cáo). |
| `tests/chatbot/chatbot-eval.test.ts` | **AC-09, AC-10, AC-11** | Đánh giá 20 kịch bản hội thoại của Chatbot AI; tỷ lệ đạt yêu cầu >= 80%. |

---

## 2. Quy trình TDD (Red - Green)
1. **Pha Đỏ (Red)**: Các test cases được viết dựa trên hợp đồng giao tiếp tại `spec.md`. Khi chạy trước khi có code triển khai tại `src/`, các bài kiểm tra sẽ báo lỗi (FAIL).
2. **Pha Xanh (Green)**: Khi mã nguồn tại `src/models/`, `src/services/` và `src/controllers/` được hiện thực ở Bước 5, các bài kiểm tra sẽ chuyển sang thành công (PASS).

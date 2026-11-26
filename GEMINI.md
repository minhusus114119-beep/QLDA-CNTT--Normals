# Quy trình phát triển phần mềm (SDD - Spec-Driven Development)

Mọi tính năng và mã nguồn trong dự án này phải tuân thủ nghiêm ngặt chu trình 5 bước:

```mermaid
flowchart LR
    A["spec.md<br/>(Cái gì - What)"] --> B["plan.md<br/>(Thế nào - How)"]
    B --> C["tasks.md<br/>(Chia nhỏ - Breakdown)"]
    C --> D["tests/<br/>(Kiểm tra - Verify)"]
    D --> E["src/ (code)<br/>(Hiện thực - Implement)"]
```

---

## 1. `spec.md` - CÁI GÌ (What)
- **Mục đích**: Định nghĩa bài toán, yêu cầu nghiệp vụ và hành vi mong đợi của hệ thống.
- **Nội dung bắt buộc**:
  - Mục tiêu & Phạm vi (Scope).
  - User Stories & Use Cases.
  - Hợp đồng Input / Output (API contract, CLI arguments, Data formats).
  - Tiêu chuẩn nghiệm thu (Acceptance Criteria / Conditions of Satisfaction).
- **Nguyên tắc**: Tuyệt đối **không** quyết định chi tiết công nghệ hoặc cài đặt thuật toán ở bước này; chỉ tập trung vào việc hệ thống làm **cái gì**.

---

## 2. `plan.md` - THẾ NÀO (How)
- **Mục đích**: Thiết kế giải pháp kỹ thuật đáp ứng toàn bộ các yêu cầu trong `spec.md`.
- **Nội dung bắt buộc**:
  - Kiến trúc hệ thống (System Architecture, Component Diagram).
  - Lựa chọn công nghệ (Tech stack, thư viện, database).
  - Mô hình dữ liệu & Schema (Data Models).
  - Luồng xử lý chi tiết & giải thuật chính.
  - Quản lý lỗi & xử lý trường hợp biên (Edge Cases).
- **Nguyên tắc**: Mọi quyết định kỹ thuật đều phải giải quyết một hoặc nhiều mục trong `spec.md`.

---

## 3. `tasks.md` - CHIA NHỎ (Breakdown)
- **Mục đích**: Phân rã kế hoạch thành các đầu việc nhỏ, có thể kiểm chứng độc lập.
- **Nội dung bắt buộc**:
  - Phân nhóm theo giai đoạn (Setup, Core Logic, Testing, Refactoring).
  - Từng task được định dạng checklist `[ ]` / `[x]`.
  - Mỗi task gắn liền với file cụ thể cần tạo/sửa và tiêu chí hoàn thành.
- **Nguyên tắc**: Chia nhỏ task đến mức mỗi task chỉ giải quyết một mục tiêu rõ ràng và có thể kiểm thử được ngay.

---

## 4. `tests/` - KIỂM TRA (Verify)
- **Mục đích**: Đảm bảo mã nguồn hoạt động chính xác theo Acceptance Criteria trong `spec.md`.
- **Nội dung bắt buộc**:
  - Unit tests cho các hàm/module cốt lõi.
  - Integration/E2E tests kiểm thử luồng nghiệp vụ.
  - Test cases cho Happy path, Edge cases và Error cases.
- **Nguyên tắc**: Ưu tiên viết test trước (TDD) hoặc song hành cùng code dựa trực tiếp trên `spec.md`. Test phải thất bại (Red) trước khi có code pass (Green).

---

## 5. `src/` (code) - HIỆN THỰC (Implement)
- **Mục đích**: Viết mã nguồn đáp ứng `spec.md` và vượt qua toàn bộ `tests`.
- **Nguyên tắc**:
  - Code chỉ viết vừa đủ để thỏa mãn `spec.md` và pass toàn bộ `tests` (nguyên tắc YAGNI - You Aren't Gonna Need It).
  - Code phải tuân theo kiến trúc đã thống nhất trong `plan.md`.
  - Không thêm tính năng phát sinh nếu chưa cập nhật ngược lại vào `spec.md`.

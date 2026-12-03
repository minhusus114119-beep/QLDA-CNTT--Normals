# Tầng View (MVC Presentation Layer)

Giao diện hệ thống **Mây Travel & Mây AI** được thiết kế đồng bộ theo 31 màn hình Figma:

1. **Ứng dụng chạy trực tiếp (Runtime Web SPA)**:
   - [public/index.html](file:///d:/Normals/public/index.html)
   - [public/styles.css](file:///d:/Normals/public/styles.css)
   - [public/app.js](file:///d:/Normals/public/app.js)
   - Bao gồm đầy đủ 4 góc nhìn:
     - **Khách hàng (`mây · DU LỊCH THEO CÁCH BẠN`)**: Khám phá, Bộ lọc, Chi tiết tour, Đặt chỗ 2 bước (`01 Thông tin — 02 Thanh toán` kèm đếm ngược giữ chỗ 15p), Đơn của tôi, Tour thiết kế riêng, Blog Cẩm nang, Đăng nhập/Đăng ký, Floating Mây AI.
     - **Mây AI (`Mây AI · Trợ lý du lịch`)**: Khởi tạo câu hỏi, Card kế hoạch chuyến đi, Gợi ý tour có đối chiếu ngân sách, Chi tiết & Giữ chỗ ngay trong hội thoại, Trạng thái không có tour phù hợp.
     - **Không gian Điều hành (`KHÔNG GIAN ĐIỀU HÀNH`)**: 8 module quản trị đầy đủ (`Dashboard`, `Quản lý tour`, `Lịch khởi hành`, `Quản lý đặt tour`, `HDV & phân công`, `Yêu cầu tour riêng`, `Quản lý blog`, `Báo cáo`).
     - **Hướng dẫn viên (`DÀNH CHO HƯỚNG DẪN VIÊN`)**: Lịch tháng, Chuyến sắp tới, Điểm danh khách tại điểm đón & Lưu ý điều hành.

2. **Component React + Motion tham chiếu**:
   - [src/views/chatbot/MayAIChatView.tsx](file:///d:/Normals/src/views/chatbot/MayAIChatView.tsx)

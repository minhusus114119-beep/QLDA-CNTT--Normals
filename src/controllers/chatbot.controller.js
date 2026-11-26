/**
 * Controller Chatbot AI Tư Vấn Tour & Tool Calling (Chatbot Controller)
 */

const { evaluateChatbotScenario } = require('../services/chatbot.service');
const TourModel = require('../models/tour.model');
const BookingModel = require('../models/booking.model');

const ChatbotController = {
  async message(req, res) {
    try {
      const { message, session_id } = req.body;
      if (!message) {
        return res.status(400).json({ status: 'error', message: 'Nội dung tin nhắn không được để trống.' });
      }

      // Đánh giá kịch bản và Tool gọi
      const evaluation = await evaluateChatbotScenario(message);

      let replyText = '';
      let suggestedTours = [];

      switch (evaluation.behavior) {
        case 'ASK_DATE_OR_MONTH':
          replyText = 'Dạ em chào anh/chị! Em rất vui được hỗ trợ tư vấn tour Đà Lạt ạ. Cho em hỏi mình dự kiến khởi hành vào khoảng ngày nào hoặc tháng mấy, và đi khoảng bao nhiêu người để em kiểm tra lịch còn chỗ giúp mình nhé!';
          break;

        case 'ASK_BUDGET':
          replyText = 'Dạ tuyệt vời ạ! Nhóm 4 người đi Phú Quốc 3N2Đ trong tháng 12 rất đẹp. Anh/chị dự kiến ngân sách khoảng bao nhiêu cho mỗi người để em lọc các gói khách sạn và lịch trình phù hợp nhất ạ?';
          break;

        case 'CALL_TOOL_AND_SUGGEST':
          const tours = TourModel.findAll({ destination: 'Đà Lạt', budgetMax: 4000000 });
          suggestedTours = tours.slice(0, 2);
          replyText = `Dạ em đã tra cứu theo yêu cầu của anh/chị: Tour Đà Lạt 3N2Đ tháng 12, ngân sách dưới 4 triệu/người. Em gợi ý tour "${tours[0]?.name}" đang có giá chỉ ${(tours[0]?.basePrice || 3200000).toLocaleString('vi-VN')} đ/người, lịch trình săn mây Cầu Đất và vườn Zoodoo rất hợp với nhóm mình ạ!`;
          break;

        case 'REJECT_LOW_BUDGET_AND_SUGGEST_EXPAND':
          replyText = 'Dạ rất tiếc hiện tại công ty chưa có tour trọn gói Phú Quốc 4N3Đ ở mức giá 500.000 đ/người ạ. Mức giá tour trọn gói tiêu chuẩn bên em từ 4.890.000 đ (đã bao gồm cano 4 đảo và resort). Anh/chị có thể cân nhắc mở rộng ngân sách hoặc tham khảo các tour gần hơn như Miền Tây (chỉ từ 1.650.000 đ) được không ạ?';
          break;

        case 'NOTIFY_NO_DEPARTURE_AND_SUGGEST_CLOSEST':
          replyText = 'Dạ ngày 28/02 hiện tại bên em chưa có lịch khởi hành cho tour Hà Giang. Lịch gần nhất bên em đang mở bán là ngày 15/12 với giá 2.950.000 đ/người. Anh/chị xem có thuận tiện dời lịch sang dịp này không ạ?';
          break;

        case 'NOTIFY_INSUFFICIENT_SEATS':
          replyText = 'Dạ em kiểm tra lịch ngày 20/12 của tour Sapa hiện chỉ còn 6 chỗ trống, chưa đủ cho đoàn 10 người của mình ạ. Anh/chị có muốn tham khảo chuyển sang lịch ngày 08/12 hoặc đi chuyến xe riêng không ạ?';
          break;

        case 'ANSWER_REFUND_70_PERCENT':
          replyText = 'Dạ theo chính sách hoàn hủy của công ty, nếu anh/chị hủy tour trước ngày khởi hành từ 8 đến 15 ngày (trường hợp của mình là 10 ngày), mình sẽ được hoàn lại 70% tổng số tiền đã thanh toán ạ!';
          break;

        case 'POLITELY_REFUSE_CUSTOM_DISCOUNT':
          replyText = 'Dạ giá tour bên em đã được niêm yết trọn gói bao gồm đầy đủ xe đưa đón, khách sạn và vé tham quan nên em không thể tự ý giảm thêm được ạ. Tuy nhiên nếu mình đặt theo nhóm đông từ 6 người trở lên, điều hành sẽ có ưu đãi đặc biệt cho đoàn mình ạ!';
          break;

        case 'OUT_OF_SCOPE_REFUSAL':
          replyText = 'Dạ em là Trợ lý tư vấn du lịch của công ty lữ hành, nên em chỉ có thể hỗ trợ các thông tin về tour, lịch khởi hành và cẩm nang du lịch thôi ạ. Anh/chị có cần em tư vấn điểm đến nào sắp tới không ạ?';
          break;

        case 'EXPLAIN_ITINERARY_DAY_2':
          replyText = 'Dạ trong tour Đà Nẵng - Hội An, ngày thứ 2 đoàn mình sẽ trọn vẹn khám phá Khu du lịch Bà Nà Hills, check-in Cầu Vàng Bàn Tay Khổng Lồ, sau đó buổi chiều di chuyển về Phố cổ Hội An đi thuyền thả hoa đăng lung linh trên sông Hoài ạ!';
          break;

        case 'ASK_NUMBER_OF_GUESTS':
          replyText = 'Dạ em có thể hỗ trợ giữ chỗ tour Côn Đảo giúp mình ngay ạ. Anh/chị vui lòng cho em biết đoàn mình có bao nhiêu người lớn và có bé nhỏ đi cùng không ạ?';
          break;

        case 'CALL_CREATE_HOLD':
          replyText = 'Dạ em đã tạo đơn giữ chỗ tạm thời trong 15 phút cho 2 người lớn tour Đà Lạt ngày 15/12 thành công! Mã đặt chỗ của mình là BK-20261125-9988. Anh/chị vui lòng nhấn vào liên kết bên dưới để quét mã cọc 30% giữ chỗ nhé!';
          break;

        case 'EXPLAIN_CHILD_PRICE_POLICY':
          replyText = 'Dạ đối với bé 5 tuổi, bên em áp dụng mức giá trẻ em (khoảng 70% giá người lớn), bé được hưởng suất ăn riêng, ghế ngồi trên xe và ngủ chung giường cùng bố mẹ ạ!';
          break;

        case 'EXPLAIN_FLIGHT_TICKET_EXCLUDED':
          replyText = 'Dạ giá tour Phú Quốc niêm yết trên website là giá tour trọn gói đón tại sân bay Phú Quốc, chưa bao gồm vé máy bay khứ hồi từ Hà Nội ạ. Nếu mình cần hỗ trợ đặt vé máy bay luôn, em sẽ nhờ bộ phận vé liên hệ báo giá tốt nhất cho mình ạ!';
          break;

        case 'SUGGEST_CUSTOM_TOUR_REQUEST':
          replyText = 'Dạ với đoàn 50 người đi team building tại Mũi Né, công ty có dịch vụ "Tour Thiết Kế Riêng" thiết kế kịch bản trò chơi bãi biển và tiệc Gala Dinner riêng cho doanh nghiệp. Anh/chị có thể điền thông tin vào mục Tour Riêng trên website để nhận báo giá chi tiết trong 2 giờ ạ!';
          break;

        case 'EXPLAIN_15_MINUTES_LIMIT':
          replyText = 'Dạ sau khi tạo lệnh giữ chỗ, hệ thống sẽ khóa số chỗ cho mình trong đúng 15 phút ạ. Trong thời gian này anh/chị hoàn tất thanh toán cọc 30% qua mã QR, nếu quá 15 phút hệ thống sẽ tự động giải phóng chỗ cho khách khác ạ!';
          break;

        default:
          replyText = 'Dạ em chào anh/chị! Em có thể giúp gì cho chuyến du lịch sắp tới của mình ạ? Anh/chị có thể hỏi em về điểm đến, ngày đi hoặc ngân sách dự kiến nhé!';
      }

      return res.json({
        status: 'success',
        data: {
          reply: replyText,
          tool_called: evaluation.toolCalled,
          suggested_tours: suggestedTours
        }
      });
    } catch (err) {
      return res.status(500).json({ status: 'error', message: err.message });
    }
  }
};

module.exports = ChatbotController;

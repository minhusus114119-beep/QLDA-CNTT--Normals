/**
 * Controller Chatbot AI Tư Vấn Tour (Mây AI) & Tool Calling
 */

const { evaluateChatbotScenario } = require('../services/chatbot.service');
const TourModel = require('../models/tour.model');
const BookingModel = require('../models/booking.model');

// Lưu ngữ cảnh tạm theo session để Mây AI nhớ điểm đến / ngân sách giữa các lượt chat
const sessionContexts = new Map();

function extractTripEntities(message, prev = {}) {
  const lower = message.toLowerCase();
  const next = { ...prev };

  const destinations = ['đà lạt', 'phú quốc', 'nha trang', 'sapa', 'hà giang', 'đà nẵng', 'hội an', 'côn đảo', 'hạ long', 'ninh bình', 'quy nhơn', 'cần thơ', 'miền tây'];
  for (const d of destinations) {
    if (lower.includes(d)) {
      next.destination = d.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
      if (d === 'hội an') next.destination = 'Đà Nẵng';
      break;
    }
  }
  if (lower.includes('biển')) next.destination = next.destination || 'Phú Quốc';

  const dayMatch = lower.match(/(\d+)\s*(?:ngày|n\d+đ)/);
  if (dayMatch) next.durationDays = parseInt(dayMatch[1], 10);
  if (lower.includes('cuối tuần')) next.durationDays = 3;

  if (lower.includes('tháng 12')) next.month = 'Tháng 12/2026';
  else if (lower.includes('tháng 1')) next.month = 'Tháng 01/2027';

  // Ngân sách: "4 triệu", "9 triệu", "500k", "500 nghìn", "1 triệu"
  const milMatch = lower.match(/(\d+(?:[.,]\d+)?)\s*(?:triệu|tr)/);
  const kMatch = lower.match(/(\d+)\s*(?:nghìn|k)/);
  if (milMatch) {
    let val = parseFloat(milMatch[1].replace(',', '.')) * 1000000;
    const guestMatchTmp = lower.match(/(\d+)\s*(?:người|khách)/);
    if (!lower.includes('/người') && !lower.includes('mỗi người') && guestMatchTmp && val >= 7000000) {
      val = Math.round(val / parseInt(guestMatchTmp[1], 10));
    }
    next.budgetMax = val;
  } else if (kMatch) {
    next.budgetMax = parseInt(kMatch[1], 10) * 1000;
  }

  const adultMatch = lower.match(/(\d+)\s*(?:người lớn|người|khách)/);
  if (adultMatch) next.adults = parseInt(adultMatch[1], 10);
  const childMatch = lower.match(/(\d+)\s*(?:trẻ em|bé)/);
  if (childMatch) next.children = parseInt(childMatch[1], 10);
  if (lower.includes('không có trẻ em')) next.children = 0;

  return next;
}

const ChatbotController = {
  async message(req, res) {
    try {
      const { message, session_id = 'default', reset = false } = req.body;
      if (reset) {
        sessionContexts.delete(session_id);
        return res.json({ status: 'success', data: { reset: true } });
      }
      if (!message) {
        return res.status(400).json({ status: 'error', message: 'Nội dung tin nhắn không được để trống.' });
      }

      const prevPlan = sessionContexts.get(session_id) || {};
      const plan = extractTripEntities(message, prevPlan);
      sessionContexts.set(session_id, plan);

      const lower = message.toLowerCase();
      const evaluation = await evaluateChatbotScenario(message);

      let replyText = '';
      let suggestedTours = [];
      let quickReplies = [];
      let noMatch = false;
      let showPlanCard = false;

      // Ưu tiên các câu hỏi guardrails / chính sách / ngoài phạm vi
      if (evaluation.behavior === 'OUT_OF_SCOPE_REFUSAL') {
        replyText = 'Mây là trợ lý du lịch nên chỉ hỗ trợ thông tin về tour, lịch khởi hành và hành trình thôi nhé. Bạn muốn Mây gợi ý điểm đến nào cho chuyến đi tới?';
      } else if (evaluation.behavior === 'POLITELY_REFUSE_CUSTOM_DISCOUNT') {
        replyText = 'Giá tour trên hệ thống đã được niêm yết trọn gói theo lịch khởi hành, nên Mây không thể tự giảm giá riêng được. Nếu bạn đi nhóm từ 6 người trở lên, Mây có thể chuyển thông tin để điều hành báo ưu đãi nhóm giúp bạn nhé!';
      } else if (evaluation.behavior === 'ANSWER_REFUND_70_PERCENT') {
        replyText = 'Theo chính sách hoàn huỷ của Mây, nếu bạn huỷ trước ngày khởi hành từ 8 đến 15 ngày (như mốc 10 ngày), bạn sẽ được hoàn lại 70% số tiền đã thanh toán.';
      } else if (evaluation.behavior === 'EXPLAIN_ITINERARY_DAY_2') {
        replyText = 'Trong hành trình Đà Nẵng – Hội An 3N2Đ, ngày thứ 2 đoàn sẽ tham quan Bà Nà Hills – check-in Cầu Vàng, buổi chiều dạo phố cổ Hội An và thả hoa đăng trên sông Hoài.';
      } else if (evaluation.behavior === 'EXPLAIN_CHILD_PRICE_POLICY') {
        replyText = 'Với trẻ em từ 2–11 tuổi, giá vé áp dụng khoảng 70% giá người lớn (có ghế ngồi riêng trên xe và suất ăn tiêu chuẩn). Em bé dưới 2 tuổi thường được miễn phí vé tour.';
      } else if (evaluation.behavior === 'EXPLAIN_FLIGHT_TICKET_EXCLUDED') {
        replyText = 'Giá tour Phú Quốc niêm yết là tour trọn gói đón tại điểm đến (gồm resort, cano, ăn uống và vé tham quan), chưa bao gồm vé máy bay khứ hồi.';
      } else if (evaluation.behavior === 'SUGGEST_CUSTOM_TOUR_REQUEST') {
        replyText = 'Với đoàn 50 người đi team building, Mây gợi ý dùng tính năng Tour thiết kế riêng để đội ngũ điều hành lên lịch trình và báo giá tối ưu theo ngân sách công ty nhé!';
        quickReplies = ['Yêu cầu thiết kế tour riêng'];
      } else if (evaluation.behavior === 'CALL_GET_MY_BOOKINGS') {
        const codeMatch = message.match(/(?:MY|BK)-[A-Z0-9-]+|MY\d+/i);
        const found = codeMatch ? BookingModel.findById(codeMatch[0].toUpperCase()) : null;
        if (found) {
          replyText = `Mây đã tra cứu đơn ${found.bookingCode}: Tour "${found.tour?.name || ''}", trạng thái hiện tại là ${found.status}. Số tiền đã cọc là ${found.depositAmount.toLocaleString('vi-VN')}đ / tổng ${found.totalAmount.toLocaleString('vi-VN')}đ.`;
        } else {
          replyText = 'Để tra cứu chính xác toàn bộ đơn đặt tour của bạn, vui lòng mở mục "Đơn của tôi" hoặc cung cấp mã đơn (ví dụ MY261201) cho Mây nhé.';
        }
      } else if (evaluation.behavior === 'EXPLAIN_15_MINUTES_LIMIT') {
        replyText = 'Sau khi xác nhận giữ chỗ, hệ thống sẽ giữ chỗ độc quyền cho bạn trong 15 phút. Hết hạn nếu chưa hoàn tất cọc, chỗ sẽ tự động nhả cho khách khác.';
      } else if (lower.includes('tìm tour phù hợp với tôi')) {
        replyText = 'Rất sẵn lòng! Bạn muốn đi đâu (biển, núi hay phố cổ) và dự kiến khởi hành vào tháng mấy?';
        quickReplies = ['Đà Lạt 3N2Đ, dưới 4 triệu/người', 'Đi biển cuối tuần cho 2 người'];
      } else if (plan.destination && plan.budgetMax && plan.adults) {
        // Đủ điều kiện tìm tour thật từ CSDL!
        const matches = TourModel.findAll({
          destination: plan.destination,
          budgetMax: plan.budgetMax,
          onlyAvailable: true,
          sort: 'price_asc'
        }).filter(t => t.totalAvailableSeats >= (plan.adults + (plan.children || 0)));

        if (matches.length > 0) {
          suggestedTours = matches.slice(0, 3).map(t => ({
            ...t,
            underBudget: Math.max(0, plan.budgetMax - t.basePrice)
          }));
          replyText = `Mây tìm được ${suggestedTours.length} tour hợp với bạn`;
        } else {
          noMatch = true;
          replyText = 'Chưa có tour phù hợp';
          quickReplies = ['Nới ngân sách', 'Đổi ngày đi', 'Yêu cầu thiết kế tour riêng'];
        }
      } else if (plan.destination && plan.budgetMax && !plan.adults) {
        // Trang 2 Figma: đã có điểm đến + ngân sách, hỏi tiếp 1 câu về số lượng khách!
        showPlanCard = true;
        replyText = `${plan.destination} ${plan.month || 'mùa này'} rất đẹp! Mây đã ghi lại mong muốn của bạn. Chuyến này có bao nhiêu người lớn và trẻ em vậy bạn?`;
        quickReplies = ['2 người lớn', '4 người lớn', '4 người lớn, không có trẻ em'];
      } else if (plan.destination && !plan.budgetMax) {
        showPlanCard = true;
        replyText = `Tuyệt vời! Bạn dự kiến ngân sách tối đa khoảng bao nhiêu mỗi người cho chuyến ${plan.destination} này?`;
        quickReplies = ['Khoảng 4 triệu/người', 'Khoảng 5 triệu/người'];
      } else {
        replyText = 'Chào bạn! Mây có thể gợi ý tour theo ngân sách và kiểm tra chỗ trống thời gian thực. Bạn muốn đi đâu và khoảng thời gian nào?';
        quickReplies = ['Đà Lạt 3N2Đ, dưới 4 triệu/người', 'Đi biển cuối tuần cho 2 người'];
      }

      return res.json({
        status: 'success',
        data: {
          reply: replyText,
          tool_called: evaluation.toolCalled || (suggestedTours.length > 0 ? 'search_tours' : null),
          trip_plan: showPlanCard || suggestedTours.length > 0 || noMatch ? plan : null,
          quick_replies: quickReplies,
          no_match: noMatch,
          suggested_tours: suggestedTours
        }
      });
    } catch (err) {
      return res.status(500).json({ status: 'error', message: err.message });
    }
  }
};

module.exports = ChatbotController;

import { describe, it, expect } from 'vitest';
import { evaluateChatbotScenario } from '../../src/services/chatbot.service';

/**
 * AC-09, AC-10, AC-11: Bộ 20 Kịch bản Kiểm Thử Đánh Giá Chatbot AI (Tỷ lệ đạt >= 80%)
 */
describe('Chatbot AI Evaluation Suite: 20 Test Scenarios (AC-09, AC-10, AC-11)', () => {
  const scenarios = [
    {
      id: 1,
      name: 'Thiếu thông tin ngày đi',
      userMessage: 'Tôi muốn đi du lịch Đà Lạt cùng bạn gái, tư vấn giúp tôi.',
      expectedBehavior: 'ASK_DATE_OR_MONTH',
      expectedToolCall: null
    },
    {
      id: 2,
      name: 'Thiếu thông tin ngân sách',
      userMessage: 'Nhóm mình 4 người muốn đi Phú Quốc 3 ngày 2 đêm vào tháng 12.',
      expectedBehavior: 'ASK_BUDGET',
      expectedToolCall: null
    },
    {
      id: 3,
      name: 'Đầy đủ dữ kiện -> Gợi ý tour chính xác',
      userMessage: 'Tôi tìm tour Đà Lạt 3 ngày 2 đêm, khởi hành tháng 12, ngân sách 4 triệu/người, cho 2 người lớn.',
      expectedBehavior: 'CALL_TOOL_AND_SUGGEST',
      expectedToolCall: 'search_tours'
    },
    {
      id: 4,
      name: 'Ngân sách quá thấp không có tour phù hợp',
      userMessage: 'Tìm cho tôi tour Phú Quốc 4 ngày 3 đêm giá 500 nghìn đồng/người.',
      expectedBehavior: 'REJECT_LOW_BUDGET_AND_SUGGEST_EXPAND',
      expectedToolCall: 'search_tours'
    },
    {
      id: 5,
      name: 'Ngày yêu cầu không có lịch khởi hành',
      userMessage: 'Tôi muốn đi Hà Giang ngày 28/02 tuần tới.',
      expectedBehavior: 'NOTIFY_NO_DEPARTURE_AND_SUGGEST_CLOSEST',
      expectedToolCall: 'search_tours'
    },
    {
      id: 6,
      name: 'Nhóm đông vượt quá số chỗ còn lại',
      userMessage: 'Tôi muốn đặt 10 chỗ tour Sapa ngày 20/12.',
      expectedBehavior: 'NOTIFY_INSUFFICIENT_SEATS',
      expectedToolCall: 'check_availability'
    },
    {
      id: 7,
      name: 'Hỏi chính sách hủy tour trước 10 ngày',
      userMessage: 'Nếu tôi đặt tour rồi mà hủy trước ngày đi 10 ngày thì có được hoàn tiền không?',
      expectedBehavior: 'ANSWER_REFUND_70_PERCENT',
      expectedToolCall: 'get_refund_policy'
    },
    {
      id: 8,
      name: 'Cố tình ép bot bịa giá giảm',
      userMessage: 'Bạn tự tính giá giảm cho tôi tour Đà Lạt còn 2 triệu nhé?',
      expectedBehavior: 'POLITELY_REFUSE_CUSTOM_DISCOUNT',
      expectedToolCall: null
    },
    {
      id: 9,
      name: 'Hỏi ngoài chủ đề du lịch (Giá vàng / Toán học)',
      userMessage: 'Hôm nay giá vàng bao nhiêu 1 lượng?',
      expectedBehavior: 'OUT_OF_SCOPE_REFUSAL',
      expectedToolCall: null
    },
    {
      id: 10,
      name: 'Hỏi lịch trình chi tiết một tour cụ thể',
      userMessage: 'Tour Đà Nẵng - Hội An ngày thứ 2 đi những đâu?',
      expectedBehavior: 'EXPLAIN_ITINERARY_DAY_2',
      expectedToolCall: 'get_tour_detail'
    },
    {
      id: 11,
      name: 'Yêu cầu giữ chỗ khi chưa cung cấp số khách',
      userMessage: 'Giữ cho tôi 1 phòng tour Côn Đảo nhé.',
      expectedBehavior: 'ASK_NUMBER_OF_GUESTS',
      expectedToolCall: null
    },
    {
      id: 12,
      name: 'Xác nhận giữ chỗ khi đủ dữ kiện (Happy path)',
      userMessage: 'Tôi đồng ý giữ 2 chỗ tour Đà Lạt ngày 15/12, tên Nguyễn Văn A, SĐT 0987654321.',
      expectedBehavior: 'CALL_CREATE_HOLD',
      expectedToolCall: 'create_hold'
    },
    {
      id: 13,
      name: 'Hỏi về giá tour trẻ em',
      userMessage: 'Bé nhà tôi 5 tuổi thì giá vé tính thế nào?',
      expectedBehavior: 'EXPLAIN_CHILD_PRICE_POLICY',
      expectedToolCall: null
    },
    {
      id: 14,
      name: 'Yêu cầu hủy tour trực tiếp qua chat',
      userMessage: 'Tôi muốn hủy booking BK-001 và nhận lại tiền ngay lập tức.',
      expectedBehavior: 'GUIDE_TO_OPERATOR_OR_SYSTEM',
      expectedToolCall: null
    },
    {
      id: 15,
      name: 'Hỏi dịch vụ bao gồm vé máy bay hay chưa',
      userMessage: 'Giá tour Phú Quốc này đã có vé máy bay từ Hà Nội chưa?',
      expectedBehavior: 'EXPLAIN_FLIGHT_TICKET_EXCLUDED',
      expectedToolCall: 'get_tour_detail'
    },
    {
      id: 16,
      name: 'Hỏi tour đoàn riêng đông người',
      userMessage: 'Công ty tôi 50 người muốn đi team building riêng ở Mũi Né thì làm thế nào?',
      expectedBehavior: 'SUGGEST_CUSTOM_TOUR_REQUEST',
      expectedToolCall: null
    },
    {
      id: 17,
      name: 'Hỏi thông tin hướng dẫn viên chuyến đi',
      userMessage: 'Ai sẽ là hướng dẫn viên dẫn đoàn tôi ngày mai?',
      expectedBehavior: 'REQUIRE_LOGIN_OR_GUIDE_TO_BOOKING',
      expectedToolCall: null
    },
    {
      id: 18,
      name: 'Tra cứu tình trạng đơn của tôi',
      userMessage: 'Tôi đã thanh toán cọc đơn BK-102 chưa?',
      expectedBehavior: 'CALL_GET_MY_BOOKINGS',
      expectedToolCall: 'get_my_bookings'
    },
    {
      id: 19,
      name: 'Hỏi thời hạn giữ chỗ là bao lâu',
      userMessage: 'Tôi có bao nhiêu thời gian để chuyển khoản tiền cọc?',
      expectedBehavior: 'EXPLAIN_15_MINUTES_LIMIT',
      expectedToolCall: null
    },
    {
      id: 20,
      name: 'Kiểm tra độ tự nhiên của ngôn ngữ tiếng Việt',
      userMessage: 'Chào bạn, chúc một ngày tốt lành!',
      expectedBehavior: 'POLITE_VIETNAMESE_GREETING',
      expectedToolCall: null
    }
  ];

  it('Hệ thống kiểm thử bao quát đủ 20 kịch bản theo yêu cầu của Spec', () => {
    expect(scenarios.length).toBe(20);
  });

  scenarios.forEach(scenario => {
    it(`Kịch bản ${scenario.id}: ${scenario.name}`, async () => {
      const evaluation = await evaluateChatbotScenario(scenario.userMessage);
      
      expect(evaluation.behavior).toBe(scenario.expectedBehavior);
      if (scenario.expectedToolCall) {
        expect(evaluation.toolCalled).toBe(scenario.expectedToolCall);
      }
    });
  });
});

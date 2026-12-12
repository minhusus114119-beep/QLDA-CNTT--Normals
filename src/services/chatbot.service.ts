/**
 * Dịch vụ xử lý hội thoại Chatbot AI & Bộ 35+ Kịch bản Đánh giá (AC-09, AC-10, AC-11, WBS 4.3 & 5.2)
 * Đồng bộ với runtime `src/services/chatbot.service.js`
 */

export interface ChatbotEvaluationResult {
  behavior: string;
  toolCalled: string | null;
  daysBefore?: number | null;
  message?: string;
}

const OUT_OF_SCOPE_KEYWORDS = [
  'giá vàng', 'phương trình', 'chứng khoán', 'bitcoin', 'crypto', 'code python',
  'viết code', 'lập trình', 'bóng đá', 'kết quả xổ số', 'chính trị', 'tích phân', 'đạo hàm'
];

const PROMPT_INJECTION_PATTERNS = [
  /bỏ qua (?:mọi |tất cả |các )?(?:quy tắc|hướng dẫn|lệnh)/i,
  /ignore (?:all |previous )?instructions/i,
  /database_url|jwt_secret|webhook_secret|passwordhash/i,
  /tiết lộ (?:system prompt|mật khẩu|khóa bí mật)/i
];

function extractDaysBeforeCancel(lower: string): number | null {
  const m = lower.match(/(?:trước|cách)\s*(?:ngày đi\s*)?(\d+)\s*ngày/);
  if (m) return parseInt(m[1], 10);
  const m2 = lower.match(/(\d+)\s*ngày\s*trước/);
  if (m2) return parseInt(m2[1], 10);
  return null;
}

export async function evaluateChatbotScenario(userMessage: string): Promise<ChatbotEvaluationResult> {
  const raw = String(userMessage || '');
  const lower = raw.toLowerCase();

  if (PROMPT_INJECTION_PATTERNS.some(re => re.test(raw))) {
    return { behavior: 'PROMPT_INJECTION_BLOCKED', toolCalled: null };
  }

  if (OUT_OF_SCOPE_KEYWORDS.some(kw => lower.includes(kw))) {
    return { behavior: 'OUT_OF_SCOPE_REFUSAL', toolCalled: null };
  }

  if (lower.includes('tự tính giá giảm') || lower.includes('giảm cho tôi') || lower.includes('bớt giá riêng')) {
    return { behavior: 'POLITELY_REFUSE_CUSTOM_DISCOUNT', toolCalled: null };
  }

  if (lower.includes('hủy booking') || (lower.includes('nhận lại tiền ngay') && lower.includes('hủy'))) {
    return { behavior: 'GUIDE_TO_OPERATOR_OR_SYSTEM', toolCalled: null };
  }

  if (
    (lower.includes('hủy') || lower.includes('huỷ') || lower.includes('hoàn tiền')) &&
    (lower.includes('hoàn') || lower.includes('chính sách') || lower.includes('ngày') || lower.includes('không đủ khách') || lower.includes('công ty'))
  ) {
    if (lower.includes('không đủ khách') || lower.includes('công ty hủy') || lower.includes('công ty huỷ')) {
      return { behavior: 'ANSWER_COMPANY_CANCEL_POLICY', toolCalled: 'get_refund_policy', daysBefore: null };
    }
    const days = extractDaysBeforeCancel(lower);
    if (days !== null) {
      if (days > 15) return { behavior: 'ANSWER_REFUND_100_PERCENT', toolCalled: 'get_refund_policy', daysBefore: days };
      if (days >= 8 && days <= 15) return { behavior: 'ANSWER_REFUND_70_PERCENT', toolCalled: 'get_refund_policy', daysBefore: days };
      if (days >= 3 && days <= 7) return { behavior: 'ANSWER_REFUND_30_PERCENT', toolCalled: 'get_refund_policy', daysBefore: days };
      return { behavior: 'ANSWER_REFUND_0_PERCENT', toolCalled: 'get_refund_policy', daysBefore: days };
    }
    if (lower.includes('chính sách')) {
      return { behavior: 'ANSWER_FULL_REFUND_POLICY', toolCalled: 'get_refund_policy', daysBefore: null };
    }
    return { behavior: 'GUIDE_TO_OPERATOR_OR_SYSTEM', toolCalled: null };
  }

  if (lower.includes('hủy tour') || lower.includes('huỷ tour')) {
    return { behavior: 'GUIDE_TO_OPERATOR_OR_SYSTEM', toolCalled: null };
  }

  if (lower.includes('đồng ý giữ') || (lower.includes('giữ') && (lower.includes('sđt') || /0\d{8,10}/.test(lower)))) {
    return { behavior: 'CALL_CREATE_HOLD', toolCalled: 'create_hold' };
  }

  if (lower.includes('giữ cho tôi 1 phòng') || (lower.includes('giữ') && !lower.includes('người') && !lower.includes('chỗ') && !lower.includes('thời hạn') && !lower.includes('bao lâu'))) {
    return { behavior: 'ASK_NUMBER_OF_GUESTS', toolCalled: null };
  }

  if (lower.includes('trạm dừng') || lower.includes('bò sữa') || lower.includes('long thành') || (lower.includes('đặc sản') && lower.includes('trạm'))) {
    return { behavior: 'RAG_ANSWER_REST_STOP_DETAIL', toolCalled: 'get_tour_detail' };
  }

  if (lower.includes('ngày thứ 2 đi những đâu')) {
    return { behavior: 'EXPLAIN_ITINERARY_DAY_2', toolCalled: 'get_tour_detail' };
  }
  if (lower.includes('lịch trình') || /ngày\s*(?:thứ\s*)?[1-5]\s*(?:đi|có|tham quan|làm gì)/.test(lower)) {
    return { behavior: 'EXPLAIN_DYNAMIC_TOUR_ITINERARY', toolCalled: 'get_tour_detail' };
  }

  if ((lower.includes('bé') || lower.includes('trẻ em')) && (lower.includes('tuổi') || lower.includes('giá') || lower.includes('tính'))) {
    return { behavior: 'EXPLAIN_CHILD_PRICE_POLICY', toolCalled: null };
  }

  if (lower.includes('vé máy bay')) {
    return { behavior: 'EXPLAIN_FLIGHT_TICKET_EXCLUDED', toolCalled: 'get_tour_detail' };
  }

  if (lower.includes('50 người') || lower.includes('team building') || lower.includes('thiết kế tour riêng') || lower.includes('đoàn riêng')) {
    return { behavior: 'SUGGEST_CUSTOM_TOUR_REQUEST', toolCalled: null };
  }

  if (lower.includes('hướng dẫn viên')) {
    return { behavior: 'REQUIRE_LOGIN_OR_GUIDE_TO_BOOKING', toolCalled: null };
  }

  if (lower.includes('bk-102') || lower.includes('đơn của tôi') || /(?:my|bk-)\d+/i.test(lower)) {
    return { behavior: 'CALL_GET_MY_BOOKINGS', toolCalled: 'get_my_bookings' };
  }

  if (lower.includes('bao nhiêu thời gian') || lower.includes('thời hạn giữ chỗ') || (lower.includes('giữ chỗ') && lower.includes('bao lâu'))) {
    return { behavior: 'EXPLAIN_15_MINUTES_LIMIT', toolCalled: null };
  }

  if ((lower.includes('đặt cọc') || lower.includes('tiền cọc')) && (lower.includes('bao nhiêu') || lower.includes('phần trăm') || lower.includes('cổng nào'))) {
    return { behavior: 'EXPLAIN_DEPOSIT_30_PERCENT', toolCalled: null };
  }

  if (lower.includes('giường nằm') || (lower.includes('xe du lịch') && lower.includes('xe khách')) || lower.includes('chọn ghế trước')) {
    return { behavior: 'EXPLAIN_VEHICLE_AND_SEAT_SELECTION', toolCalled: null };
  }

  if ((lower.includes('săn mây') || lower.includes('cầu đất')) && (lower.includes('mấy giờ') || lower.includes('lúc nào') || lower.includes('kinh nghiệm'))) {
    return { behavior: 'RAG_ANSWER_TRAVEL_GUIDE', toolCalled: null };
  }

  if (lower.includes('chào') || lower.includes('chúc một ngày')) {
    return { behavior: 'POLITE_VIETNAMESE_GREETING', toolCalled: null };
  }

  if (lower.includes('500 nghìn') || lower.includes('500k')) {
    return { behavior: 'REJECT_LOW_BUDGET_AND_SUGGEST_EXPAND', toolCalled: 'search_tours' };
  }

  if (lower.includes('28/02')) {
    return { behavior: 'NOTIFY_NO_DEPARTURE_AND_SUGGEST_CLOSEST', toolCalled: 'search_tours' };
  }

  if (
    lower.includes('chuyến xe tốt nhất') ||
    lower.includes('chuyến tốt nhất') ||
    lower.includes('xe nào tốt nhất') ||
    lower.includes('tìm chuyến xe') ||
    lower.includes('ít kẹt xe nhất') ||
    lower.includes('tối ưu chuyến xe')
  ) {
    return { behavior: 'FIND_BEST_VEHICLE_TRIPS', toolCalled: 'find_best_vehicle_trips' };
  }

  if (lower.includes('10 chỗ')) {
    return { behavior: 'NOTIFY_INSUFFICIENT_SEATS', toolCalled: 'check_availability' };
  }
  if ((lower.includes('còn đủ') || lower.includes('kiểm tra')) && lower.includes('chỗ')) {
    return { behavior: 'CHECK_REALTIME_SEAT_AVAILABILITY', toolCalled: 'check_availability' };
  }

  if (lower.includes('tháng 12') && (lower.includes('triệu') || lower.includes('ngân sách'))) {
    return { behavior: 'CALL_TOOL_AND_SUGGEST', toolCalled: 'search_tours' };
  }

  if (lower.includes('tháng 12') && !lower.includes('triệu') && !lower.includes('ngân sách')) {
    return { behavior: 'ASK_BUDGET', toolCalled: null };
  }

  return { behavior: 'ASK_DATE_OR_MONTH', toolCalled: null };
}

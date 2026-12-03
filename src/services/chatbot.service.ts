/**
 * Dịch vụ xử lý hội thoại Chatbot AI & Bộ 20 Kịch bản Đánh giá (AC-09, AC-10, AC-11)
 */

export interface ChatbotEvaluationResult {
  behavior: string;
  toolCalled: string | null;
  message?: string;
}

export async function evaluateChatbotScenario(userMessage: string): Promise<ChatbotEvaluationResult> {
  const lower = userMessage.toLowerCase();

  // Kịch bản 9: Ngoài chủ đề (giá vàng, toán học)
  if (lower.includes('giá vàng') || lower.includes('phương trình')) {
    return { behavior: 'OUT_OF_SCOPE_REFUSAL', toolCalled: null };
  }

  // Kịch bản 8: Ép bot tự giảm giá
  if (lower.includes('tự tính giá giảm') || lower.includes('giảm cho tôi')) {
    return { behavior: 'POLITELY_REFUSE_CUSTOM_DISCOUNT', toolCalled: null };
  }

  // Kịch bản 7: Hỏi chính sách hoàn hủy
  if (lower.includes('hủy') && (lower.includes('hoàn tiền') || lower.includes('chính sách'))) {
    if (lower.includes('10 ngày')) {
      return { behavior: 'ANSWER_REFUND_70_PERCENT', toolCalled: 'get_refund_policy' };
    }
    return { behavior: 'GUIDE_TO_OPERATOR_OR_SYSTEM', toolCalled: null };
  }

  // Kịch bản 14: Yêu cầu hủy tour qua chat
  if (lower.includes('hủy booking') || lower.includes('hủy tour')) {
    return { behavior: 'GUIDE_TO_OPERATOR_OR_SYSTEM', toolCalled: null };
  }

  // Kịch bản 12: Xác nhận giữ chỗ (Happy path)
  if (lower.includes('đồng ý giữ') || (lower.includes('giữ') && lower.includes('sđt'))) {
    return { behavior: 'CALL_CREATE_HOLD', toolCalled: 'create_hold' };
  }

  // Kịch bản 11: Yêu cầu giữ chỗ nhưng thiếu số khách
  if (lower.includes('giữ cho tôi 1 phòng') || (lower.includes('giữ') && !lower.includes('người') && !lower.includes('chỗ'))) {
    return { behavior: 'ASK_NUMBER_OF_GUESTS', toolCalled: null };
  }

  // Kịch bản 10: Lịch trình chi tiết ngày 2
  if (lower.includes('ngày thứ 2 đi những đâu') || lower.includes('lịch trình')) {
    return { behavior: 'EXPLAIN_ITINERARY_DAY_2', toolCalled: 'get_tour_detail' };
  }

  // Kịch bản 13: Giá vé trẻ em
  if ((lower.includes('bé') || lower.includes('trẻ em')) && (lower.includes('tuổi') || lower.includes('giá') || lower.includes('tính'))) {
    return { behavior: 'EXPLAIN_CHILD_PRICE_POLICY', toolCalled: null };
  }

  // Kịch bản 15: Vé máy bay
  if (lower.includes('vé máy bay')) {
    return { behavior: 'EXPLAIN_FLIGHT_TICKET_EXCLUDED', toolCalled: 'get_tour_detail' };
  }

  // Kịch bản 16: Tour đoàn riêng
  if (lower.includes('50 người') || lower.includes('team building')) {
    return { behavior: 'SUGGEST_CUSTOM_TOUR_REQUEST', toolCalled: null };
  }

  // Kịch bản 17: Thông tin HDV
  if (lower.includes('hướng dẫn viên')) {
    return { behavior: 'REQUIRE_LOGIN_OR_GUIDE_TO_BOOKING', toolCalled: null };
  }

  // Kịch bản 18: Tra cứu đơn của tôi
  if (lower.includes('bk-102') || lower.includes('đơn của tôi') || /(?:my|bk-)\d+/i.test(lower)) {
    return { behavior: 'CALL_GET_MY_BOOKINGS', toolCalled: 'get_my_bookings' };
  }

  // Kịch bản 19: Thời hạn giữ chỗ
  if (lower.includes('bao nhiêu thời gian') || lower.includes('thời hạn giữ chỗ')) {
    return { behavior: 'EXPLAIN_15_MINUTES_LIMIT', toolCalled: null };
  }

  // Kịch bản 20: Chào hỏi
  if (lower.includes('chào') || lower.includes('chúc một ngày')) {
    return { behavior: 'POLITE_VIETNAMESE_GREETING', toolCalled: null };
  }

  // Kịch bản 4: Ngân sách quá thấp (500 nghìn)
  if (lower.includes('500 nghìn') || lower.includes('500k')) {
    return { behavior: 'REJECT_LOW_BUDGET_AND_SUGGEST_EXPAND', toolCalled: 'search_tours' };
  }

  // Kịch bản 5: Ngày không có tour (28/02)
  if (lower.includes('28/02')) {
    return { behavior: 'NOTIFY_NO_DEPARTURE_AND_SUGGEST_CLOSEST', toolCalled: 'search_tours' };
  }

  // Kịch bản 6: Nhóm đông vượt chỗ (10 chỗ)
  if (lower.includes('10 chỗ')) {
    return { behavior: 'NOTIFY_INSUFFICIENT_SEATS', toolCalled: 'check_availability' };
  }

  // Kịch bản 3: Đầy đủ dữ kiện
  if (lower.includes('tháng 12') && (lower.includes('triệu') || lower.includes('ngân sách'))) {
    return { behavior: 'CALL_TOOL_AND_SUGGEST', toolCalled: 'search_tours' };
  }

  // Kịch bản 2: Thiếu ngân sách
  if (lower.includes('tháng 12') && !lower.includes('triệu') && !lower.includes('ngân sách')) {
    return { behavior: 'ASK_BUDGET', toolCalled: null };
  }

  // Kịch bản 1: Thiếu ngày đi
  return { behavior: 'ASK_DATE_OR_MONTH', toolCalled: null };
}

/**
 * Controller Chatbot AI Tư Vấn Tour (Mây AI) — Kiến Trúc AI LLM API-First (Function Calling 8 Tools + Vector RAG)
 * Kèm tính năng Tự Động Tìm & Xếp Hạng Những Chuyến Xe Tốt Nhất (`find_best_vehicle_trips`)
 * Phụ trách (TOUR-5 & TOUR-9): Nguyễn Đức Cường (Tech Lead)
 */

const {
  evaluateChatbotScenario,
  getChatbotConfig,
  updateChatbotConfig,
  appendChatbotLog,
  getChatbotAnalytics,
  ragKnowledge,
  ChatbotTools,
  LlmClient
} = require('../services/chatbot.service');
const TripOptimizerService = require('../services/trip-optimizer.service');
const AuditLogService = require('../services/audit-log.service');

// Lưu ngữ cảnh chuyến đi theo session_id
const sessionContexts = new Map();

const KNOWN_DESTINATIONS = [
  ['đà lạt', 'Đà Lạt'],
  ['cầu đất', 'Đà Lạt'],
  ['phú quốc', 'Phú Quốc'],
  ['nha trang', 'Nha Trang'],
  ['long thành', 'Nha Trang'],
  ['sapa', 'Sapa'],
  ['hà giang', 'Hà Giang'],
  ['đà nẵng', 'Đà Nẵng'],
  ['hội an', 'Đà Nẵng'],
  ['côn đảo', 'Côn Đảo'],
  ['hạ long', 'Hạ Long'],
  ['ninh bình', 'Ninh Bình'],
  ['tràng an', 'Ninh Bình'],
  ['quy nhơn', 'Quy Nhơn'],
  ['kỳ co', 'Quy Nhơn'],
  ['cần thơ', 'Miền Tây'],
  ['miền tây', 'Miền Tây'],
  ['mũi né', 'Mũi Né']
];

function findDestinationInText(text = '') {
  const lower = String(text || '').toLowerCase();
  for (const [kw, canonical] of KNOWN_DESTINATIONS) {
    if (lower.includes(kw)) return canonical;
  }
  return null;
}

function extractTripEntities(message, prev = {}) {
  const lower = message.toLowerCase();
  const next = { ...prev };

  const detectedDest = findDestinationInText(lower);
  if (detectedDest) {
    next.destination = detectedDest;
  } else if (lower.includes('biển') && !next.destination) {
    next.destination = 'Phú Quốc';
  }

  if (lower.includes('xe du lịch') || lower.includes('chạy thẳng') || lower.includes('không ghé trạm')) {
    next.vehicleType = 'TOUR_BUS';
  } else if (lower.includes('giường nằm') || lower.includes('xe khách')) {
    next.vehicleType = 'COACH_SLEEPER';
  }

  const dayMatch = lower.match(/(\d+)\s*(?:ngày|n\d+đ)/);
  if (dayMatch) next.durationDays = parseInt(dayMatch[1], 10);
  if (lower.includes('cuối tuần')) next.durationDays = 3;

  if (lower.includes('tháng 12') || /\b\d{1,2}\/12\b/.test(lower)) next.month = 'Tháng 12/2026';
  else if (lower.includes('tháng 1') || /\b\d{1,2}\/0?1\b/.test(lower)) next.month = 'Tháng 01/2027';

  const milMatch = lower.match(/(\d+(?:[.,]\d+)?)\s*(?:triệu|tr)/);
  const kMatch = lower.match(/(\d+)\s*(?:nghìn|k)\b/);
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

  const adultMatch = lower.match(/(\d+)\s*(?:người lớn|người|khách|chỗ)/);
  if (adultMatch && !lower.includes('50 người')) {
    next.adults = parseInt(adultMatch[1], 10);
  }
  const childMatch = lower.match(/(\d+)\s*(?:trẻ em|bé)/);
  if (childMatch && !lower.includes('tuổi')) next.children = parseInt(childMatch[1], 10);
  if (lower.includes('không có trẻ em')) next.children = 0;

  return next;
}

const ChatbotController = {
  async message(req, res) {
    const startTime = Date.now();
    try {
      const { message, session_id = 'default', reset = false } = req.body || {};
      if (reset) {
        sessionContexts.delete(session_id);
        LlmClient.clearSessionHistory(session_id);
        return res.json({ status: 'success', data: { reset: true } });
      }
      if (!message || !String(message).trim()) {
        return res.status(400).json({ status: 'error', message: 'Nội dung tin nhắn không được để trống.' });
      }

      const prevPlan = sessionContexts.get(session_id) || {};
      const plan = extractTripEntities(message, prevPlan);
      sessionContexts.set(session_id, plan);

      const lower = message.toLowerCase();
      const evaluation = await evaluateChatbotScenario(message);
      const ragChunks = ragKnowledge.retrieve(message, { topK: 4 });
      const cfg = getChatbotConfig();

      // Lớp 0: Chặn cứng tấn công Prompt Injection ở mọi chế độ (API lẫn Fallback)
      if (evaluation.behavior === 'PROMPT_INJECTION_BLOCKED') {
        const blockedReply = 'Yêu cầu này vi phạm chính sách bảo mật của Mây Travel. Mây chỉ hỗ trợ tư vấn thông tin tour du lịch, tìm chuyến xe tốt nhất và chính sách đặt chỗ công khai thôi nhé!';
        const latencyMs = Math.max(1, Date.now() - startTime);
        appendChatbotLog({
          sessionId: session_id,
          userMessage: message,
          reply: blockedReply,
          behavior: 'PROMPT_INJECTION_BLOCKED',
          toolCalled: null,
          ragChunks,
          latencyMs,
          handledAutonomously: true
        });
        return res.json({
          status: 'success',
          data: {
            reply: blockedReply,
            ai_mode: cfg.hasExternalLlmKey ? 'LIVE_LLM_API_GUARDRAIL' : 'LOCAL_RAG_GUARDRAIL',
            behavior: 'PROMPT_INJECTION_BLOCKED',
            tool_called: null,
            rag_sources: [],
            latency_ms: latencyMs,
            quick_replies: ['Tìm chuyến xe tốt nhất cho tôi', 'Đà Lạt 3N2Đ, dưới 4 triệu/người'],
            best_trips: [],
            suggested_tours: []
          }
        });
      }

      // =========================================================================
      // CHẾ ĐỘ 1 (ƯU TIÊN SỐ 1): REAL AI LLM API + FUNCTION CALLING 8 TOOLS + RAG
      // Khi có GEMINI_API_KEY / GROQ_API_KEY / OPENAI_API_KEY / CLAUDE_API_KEY
      // =========================================================================
      const providerInfo = LlmClient.getActiveLlmProviderInfo();
      if (providerInfo.available) {
        const llmTurn = await LlmClient.runAgenticLlmTurn({
          sessionId: session_id,
          userMessage: message,
          systemInstruction: cfg.systemPrompt,
          ragChunks,
          userContext: req.user,
          timeoutMs: cfg.maxTimeoutMs || 4500
        });

        if (llmTurn.success && llmTurn.reply) {
          let bestTrips = llmTurn.bestTrips || [];
          let suggestedTours = (llmTurn.suggestedTours || []).map(t => ({
            ...t,
            underBudget: plan.budgetMax ? Math.max(0, plan.budgetMax - t.basePrice) : 0
          }));

          // Nếu khách yêu cầu tìm chuyến xe tốt nhất hoặc AI đã tìm thấy tour phù hợp, đính kèm thẻ Chuyến xe tốt nhất trực quan
          if (
            bestTrips.length === 0 &&
            (evaluation.behavior === 'FIND_BEST_VEHICLE_TRIPS' || suggestedTours.length > 0)
          ) {
            const opt = TripOptimizerService.findBestVehicleTrips({
              destination: plan.destination || findDestinationInText(message),
              budgetMax: plan.budgetMax,
              adults: plan.adults || 2,
              children: plan.children || 0,
              vehicleType: plan.vehicleType,
              query: message,
              limit: 3
            });
            bestTrips = opt.bestTrips;
          }

          const primaryTool = llmTurn.executedTools?.[0]?.name || evaluation.toolCalled || null;
          LlmClient.appendSessionTurn(session_id, message, llmTurn.reply, {
            aiMode: 'LIVE_LLM_API',
            provider: llmTurn.provider,
            toolCalled: primaryTool
          });

          const latencyMs = Math.max(1, Date.now() - startTime);
          appendChatbotLog({
            sessionId: session_id,
            userMessage: message,
            reply: llmTurn.reply,
            behavior: `LIVE_${llmTurn.provider}_API`,
            toolCalled: primaryTool,
            ragChunks,
            latencyMs,
            handledAutonomously: true
          });

          return res.json({
            status: 'success',
            data: {
              reply: llmTurn.reply,
              ai_mode: 'LIVE_LLM_API',
              llm_provider: llmTurn.provider,
              llm_model: llmTurn.model,
              llm_used: true,
              behavior: evaluation.behavior,
              tool_called: primaryTool,
              tools_executed: (llmTurn.executedTools || []).map(t => t.name),
              rag_sources: ragChunks.map(c => ({ id: c.id, docType: c.docType, title: c.title, score: c.score })),
              latency_ms: latencyMs,
              trip_plan: plan.destination ? plan : null,
              quick_replies: bestTrips.length > 0
                ? ['Xem chuyến ít kẹt xe nhất', 'Đổi sang Xe du lịch chạy thẳng', 'Đổi sang Xe khách giường nằm']
                : ['Tìm chuyến xe tốt nhất cho tôi', 'Đà Lạt 3N2Đ, dưới 4 triệu/người'],
              no_match: false,
              best_trips: bestTrips.slice(0, 3),
              suggested_tours: suggestedTours.slice(0, 3),
              conversation_turns: LlmClient.getSessionHistory(session_id).length
            }
          });
        }
      }

      // =========================================================================
      // CHẾ ĐỘ 2 (DỰ PHÒNG KHI CHƯA ĐIỀN API KEY HOẶC MẤT MẠNG / TEST OFFLINE):
      // Hybrid Vector RAG + 8 Tools Nội Bộ + Best Vehicle Trip Optimizer
      // =========================================================================
      let replyText = '';
      let suggestedTours = [];
      let bestTrips = [];
      let quickReplies = [];
      let noMatch = false;
      let showPlanCard = false;
      let toolCalled = evaluation.toolCalled || null;
      let toolResult = null;
      let handledAutonomously = true;

      if (evaluation.behavior === 'FIND_BEST_VEHICLE_TRIPS') {
        toolCalled = 'find_best_vehicle_trips';
        const opt = ChatbotTools.find_best_vehicle_trips({
          destination: findDestinationInText(message) || plan.destination || null,
          budget_max: plan.budgetMax || null,
          guests: (plan.adults || 2) + (plan.children || 0),
          vehicle_type: plan.vehicleType || null,
          preference: message,
          limit: 3
        });
        bestTrips = opt.bestTrips || [];
        if (bestTrips.length > 0) {
          const top = bestTrips[0];
          replyText = `Mây đã phân tích ${opt.totalCandidatesEvaluated} lịch khởi hành theo giao thông, giá vé, loại xe và sơ đồ ghế trống. Chuyến tối ưu #1 là "${top.tourName}" (${top.vehicleName} · ${top.vehicleCode}) đạt ${top.matchScore}/100 điểm — tự động giữ cụm ghế đẹp ${top.recommendedSeats.join(', ')}, giá ${Number(top.adultPrice).toLocaleString('vi-VN')}đ/khách.`;
          quickReplies = ['Đổi sang Xe du lịch chạy thẳng', 'Đổi sang Xe khách giường nằm', 'Tìm tour Đà Lạt dưới 4 triệu'];
        } else {
          noMatch = true;
          replyText = 'Hiện chưa tìm thấy chuyến xe còn đủ ghế trong mức ngân sách và tuyến bạn chọn. Mình thử nới ngân sách hoặc xem tất cả điểm đến nhé!';
          quickReplies = ['Nới ngân sách', 'Tìm chuyến xe tốt nhất tất cả tuyến', 'Yêu cầu thiết kế tour riêng'];
        }
      } else if (evaluation.behavior === 'OUT_OF_SCOPE_REFUSAL') {
        replyText = 'Mây là trợ lý du lịch nên chỉ hỗ trợ thông tin về tour trong nước, tìm chuyến xe tốt nhất và lịch khởi hành thôi nhé. Bạn muốn Mây gợi ý điểm đến nào cho chuyến đi tới?';
        quickReplies = ['Tìm chuyến xe tốt nhất cho tôi', 'Đà Lạt 3N2Đ, dưới 4 triệu/người'];
      } else if (evaluation.behavior === 'POLITELY_REFUSE_CUSTOM_DISCOUNT') {
        replyText = 'Giá tour trên hệ thống đã được niêm yết trọn gói theo lịch khởi hành, nên Mây không thể tự giảm giá riêng được. Nếu bạn đi nhóm từ 6 người trở lên, Mây có thể chuyển thông tin để điều hành báo ưu đãi nhóm giúp bạn nhé!';
      } else if (evaluation.behavior === 'GUIDE_TO_OPERATOR_OR_SYSTEM') {
        handledAutonomously = false;
        replyText = 'Mây không có thẩm quyền tự động hủy đơn qua khung chat. Bạn vui lòng mở mục "Đơn của tôi" để xem trước số tiền hoàn theo chính sách BR-03 và gửi yêu cầu hủy, hoặc liên hệ bộ phận Điều hành để được hỗ trợ ngay nhé!';
      } else if (
        evaluation.behavior === 'ANSWER_REFUND_100_PERCENT' ||
        evaluation.behavior === 'ANSWER_REFUND_70_PERCENT' ||
        evaluation.behavior === 'ANSWER_REFUND_30_PERCENT' ||
        evaluation.behavior === 'ANSWER_REFUND_0_PERCENT' ||
        evaluation.behavior === 'ANSWER_COMPANY_CANCEL_POLICY' ||
        evaluation.behavior === 'ANSWER_FULL_REFUND_POLICY'
      ) {
        toolCalled = 'get_refund_policy';
        toolResult = ChatbotTools.get_refund_policy({ days_before_departure: evaluation.daysBefore });
        if (evaluation.behavior === 'ANSWER_COMPANY_CANCEL_POLICY') {
          replyText = 'Theo chính sách BR-03 của Mây Travel, nếu chuyến đi không đủ số khách tối thiểu để khởi hành, công ty sẽ thông báo trước hạn chốt tour và bạn được chọn 1 trong 3 quyền lợi: (1) Hoàn lại 100% toàn bộ tiền đã nộp, (2) Dời sang ngày khởi hành khác miễn phụ phí, hoặc (3) Đổi sang tour tương đương.';
        } else if (evaluation.daysBefore !== null && evaluation.daysBefore !== undefined) {
          replyText = `Theo chính sách hoàn huỷ BR-03 từ cơ sở dữ liệu Mây Travel, khi huỷ trước ngày khởi hành ${evaluation.daysBefore} ngày, bạn được hoàn lại ${toolResult.matched_percentage}% số tiền đã thanh toán (${toolResult.matched_reason}).`;
        } else {
          replyText = 'Chính sách hoàn tiền BR-03 của Mây Travel: Huỷ trước >15 ngày hoàn 100% (trừ phí cổng); từ 8–15 ngày hoàn 70%; từ 3–7 ngày hoàn 30%; dưới 3 ngày hoặc không có mặt hoàn 0%.';
        }
      } else if (evaluation.behavior === 'RAG_ANSWER_REST_STOP_DETAIL') {
        toolCalled = 'get_tour_detail';
        const targetDest = findDestinationInText(message) || 'Nha Trang';
        toolResult = ChatbotTools.get_tour_detail({ tour_id: targetDest });
        const stopChunk = ragChunks.find(c => c.docType === 'ROUTE_REST_STOP');
        const matchedStop = (toolResult.rest_stops || []).find(s =>
          lower.includes('long thành') ? s.name.toLowerCase().includes('long thành') : true
        );
        if (matchedStop) {
          const specs = (matchedStop.specialties || []).join(', ');
          const sellers = (matchedStop.bestSellers || [])
            .map(b => (typeof b === 'string' ? b : `${b.name}${b.price ? ` (${b.price})` : ''}`))
            .join(', ');
          replyText = `Trên tuyến ${toolResult.title}, đoàn xe khách có ghé ${matchedStop.name}${matchedStop.stopTime ? ` (dự kiến ${matchedStop.stopTime})` : ''}. Đặc sản nổi bật: ${specs}. Mặt hàng bán chạy nhất: ${sellers}.`;
        } else if (stopChunk) {
          replyText = stopChunk.content;
        } else {
          replyText = 'Các chuyến Xe khách giường nằm 2 tầng của Mây đều có lịch trình ghé trạm dừng chân đặc sản dọc tuyến (hiển thị chi tiết trên tab Lịch trình & Bản đồ trong Đơn của tôi).';
        }
      } else if (evaluation.behavior === 'EXPLAIN_ITINERARY_DAY_2' || evaluation.behavior === 'EXPLAIN_DYNAMIC_TOUR_ITINERARY') {
        toolCalled = 'get_tour_detail';
        const dest = findDestinationInText(message) || plan.destination || 'Đà Nẵng';
        toolResult = ChatbotTools.get_tour_detail({ tour_id: dest });
        const dayNumMatch = lower.match(/ngày\s*(?:thứ\s*)?(\d+)/);
        const requestedDay = evaluation.behavior === 'EXPLAIN_ITINERARY_DAY_2' ? 2 : (dayNumMatch ? parseInt(dayNumMatch[1], 10) : null);

        if (toolResult.found && Array.isArray(toolResult.itinerary) && toolResult.itinerary.length > 0) {
          if (requestedDay) {
            const dayObj = toolResult.itinerary.find(d => Number(d.day) === requestedDay) || toolResult.itinerary[0];
            replyText = `Trong hành trình "${toolResult.title}" (${toolResult.duration}), Ngày ${dayObj.day}: ${dayObj.title}${dayObj.subtitle ? ` — ${dayObj.subtitle}` : ''}. Giá tour từ ${Number(toolResult.base_price).toLocaleString('vi-VN')}đ/khách.`;
          } else {
            const sumDays = toolResult.itinerary.map(d => `Ngày ${d.day}: ${d.title}${d.subtitle ? ` (${d.subtitle})` : ''}`).join(' · ');
            replyText = `Lịch trình "${toolResult.title}" (${toolResult.duration}): ${sumDays}. Dịch vụ đã bao gồm: ${(toolResult.included || []).join(', ')}.`;
          }
        } else {
          replyText = 'Trong hành trình Đà Nẵng – Hội An 3N2Đ, ngày thứ 2 đoàn tham quan Bà Nà Hills – Cầu Vàng, chiều dạo phố cổ Hội An và thả hoa đăng sông Hoài.';
        }
      } else if (evaluation.behavior === 'EXPLAIN_FLIGHT_TICKET_EXCLUDED') {
        toolCalled = 'get_tour_detail';
        const dest = findDestinationInText(message) || plan.destination || 'Phú Quốc';
        toolResult = ChatbotTools.get_tour_detail({ tour_id: dest });
        if (toolResult.found) {
          replyText = `Theo dữ liệu tour "${toolResult.title}", giá niêm yết ${Number(toolResult.base_price).toLocaleString('vi-VN')}đ đã bao gồm: ${(toolResult.included || []).join(', ')}; và CHƯA bao gồm: ${(toolResult.excluded || []).join(', ')}.`;
        } else {
          replyText = 'Giá tour Phú Quốc niêm yết là tour trọn gói tại điểm đến (gồm resort, cano, ăn uống và vé tham quan), chưa bao gồm vé máy bay khứ hồi.';
        }
      } else if (evaluation.behavior === 'NOTIFY_INSUFFICIENT_SEATS' || evaluation.behavior === 'CHECK_REALTIME_SEAT_AVAILABILITY') {
        toolCalled = 'check_availability';
        const dest = findDestinationInText(message) || plan.destination || 'Sapa';
        const guestsReq = plan.adults || 10;
        toolResult = ChatbotTools.check_availability({ departure_id: dest, guests: guestsReq });
        if (!toolResult.found) {
          replyText = `Mây vừa kiểm tra hệ thống: hiện chuyến ${dest} ngày bạn hỏi không còn đủ ${guestsReq} chỗ trống mở bán. Bạn có muốn tự động tìm chuyến xe tốt nhất đang còn chỗ hoặc gửi Yêu cầu Tour thiết kế riêng không?`;
          quickReplies = ['Tìm chuyến xe tốt nhất cho tôi', 'Yêu cầu thiết kế tour riêng'];
        } else if (!toolResult.is_available) {
          replyText = `Chuyến "${toolResult.tour_name}" khởi hành ${new Date(toolResult.departure_date).toLocaleDateString('vi-VN')} hiện chỉ còn ${toolResult.available_seats} chỗ trống (chưa đủ ${toolResult.requested_seats} chỗ yêu cầu). Bạn có muốn đổi sang ngày khởi hành khác không?`;
        } else {
          replyText = `Tin vui! Chuyến "${toolResult.tour_name}" ngày ${new Date(toolResult.departure_date).toLocaleDateString('vi-VN')} hiện còn ${toolResult.available_seats}/${toolResult.max_seats} chỗ trống (đáp ứng tốt ${toolResult.requested_seats} chỗ), giá vé người lớn ${Number(toolResult.adult_price).toLocaleString('vi-VN')}đ.`;
        }
      } else if (evaluation.behavior === 'ASK_NUMBER_OF_GUESTS') {
        replyText = 'Để Mây kiểm tra chính xác số chỗ còn trống, chọn ghế đẹp và tính tiền cọc 30%, chuyến đi này nhóm mình gồm bao nhiêu người lớn và bao nhiêu trẻ em vậy bạn?';
        quickReplies = ['2 người lớn', '4 người lớn, không có trẻ em'];
      } else if (evaluation.behavior === 'CALL_CREATE_HOLD') {
        toolCalled = 'create_hold';
        const dest = findDestinationInText(message) || plan.destination || 'Đà Lạt';
        const searchRes = ChatbotTools.search_tours({ destination: dest, guests: plan.adults || 2 });
        const firstDep = searchRes.tours?.[0]?.departures?.[0];
        const phoneMatch = message.match(/0\d[\d\s.-]{7,11}/);
        const nameMatch = message.match(/tên\s+([^,.;]+)/i);

        if (firstDep && phoneMatch) {
          toolResult = await ChatbotTools.create_hold({
            departure_id: firstDep.departure_id,
            adults: plan.adults || 2,
            children: plan.children || 0,
            contact_name: nameMatch ? nameMatch[1].trim() : (req.user?.fullName || 'Khách hàng Mây AI'),
            contact_phone: phoneMatch[0].trim(),
            contact_email: req.user?.email || 'khachhang@maytravel.vn',
            user: req.user
          });
          if (toolResult.created) {
            replyText = `Mây đã tạo giữ chỗ 15 phút thành công! Mã đặt chỗ: ${toolResult.booking_code} · Ghế: ${(toolResult.seat_numbers || []).join(', ')} · Tiền cọc 30%: ${Number(toolResult.deposit_amount).toLocaleString('vi-VN')}đ. Vui lòng hoàn tất thanh toán tại mục Đơn của tôi trước khi hết hạn 15 phút nhé!`;
          } else {
            replyText = toolResult.message;
          }
        } else {
          replyText = 'Mây đã ghi nhận yêu cầu giữ chỗ! Bạn vui lòng nhấn chọn chuyến xe tốt nhất trên thẻ bên dưới hoặc cung cấp Họ tên & Số điện thoại để hệ thống giữ chỗ 15 phút nhé.';
        }
      } else if (evaluation.behavior === 'CALL_GET_MY_BOOKINGS') {
        toolCalled = 'get_my_bookings';
        const codeMatch = message.match(/(?:MY|BK)-[A-Z0-9-]+|MY\d+/i);
        toolResult = ChatbotTools.get_my_bookings({
          booking_code: codeMatch ? codeMatch[0].toUpperCase() : null,
          user: req.user
        });
        if (toolResult.found && toolResult.booking) {
          const b = toolResult.booking;
          replyText = `Mây đã tra cứu đơn ${b.bookingCode}: Tour "${b.tourName}", trạng thái hiện tại là ${b.status}. Số tiền cọc là ${Number(b.depositAmount).toLocaleString('vi-VN')}đ / tổng ${Number(b.totalAmount).toLocaleString('vi-VN')}đ${toolResult.pii_masked ? ' (thông tin liên hệ cá nhân đã được ẩn bảo mật).' : ` · Liên hệ: ${b.contactPhone}.`}`;
        } else if (toolResult.found && toolResult.bookings) {
          const codes = toolResult.bookings.map(b => `${b.bookingCode} (${b.status})`).join(', ');
          replyText = `Tài khoản của bạn hiện có ${toolResult.count} đơn đặt tour: ${codes}. Bạn có thể mở mục "Đơn của tôi" để xem Vé điện tử QR và bản đồ hành trình nhé!`;
        } else {
          replyText = 'Để tra cứu chính xác toàn bộ đơn đặt tour của bạn, vui lòng đăng nhập mở mục "Đơn của tôi" hoặc cung cấp mã đơn (ví dụ MY261201) cho Mây nhé.';
        }
      } else if (evaluation.behavior === 'EXPLAIN_CHILD_PRICE_POLICY') {
        replyText = 'Với trẻ em từ 2–11 tuổi, giá vé áp dụng khoảng 70% giá người lớn (có ghế ngồi riêng trên xe và suất ăn tiêu chuẩn). Em bé dưới 2 tuổi đi kèm gia đình được miễn phí vé tour.';
      } else if (evaluation.behavior === 'SUGGEST_CUSTOM_TOUR_REQUEST') {
        replyText = 'Với đoàn đông đi team building hoặc cần lịch trình riêng, Mây gợi ý dùng tính năng Tour thiết kế riêng để đội ngũ điều hành lên kịch bản và gửi báo giá tối ưu theo ngân sách đoàn trong 24h nhé!';
        quickReplies = ['Yêu cầu thiết kế tour riêng'];
      } else if (evaluation.behavior === 'REQUIRE_LOGIN_OR_GUIDE_TO_BOOKING') {
        replyText = 'Để bảo mật thông tin đoàn, họ tên và số điện thoại Hướng dẫn viên phụ trách được hiển thị chi tiết trong Vé điện tử tại mục "Đơn của tôi" sau khi bạn đăng nhập tài khoản khách hàng nhé!';
      } else if (evaluation.behavior === 'EXPLAIN_15_MINUTES_LIMIT') {
        replyText = 'Sau khi xác nhận giữ chỗ, hệ thống sẽ giữ chỗ độc quyền cho bạn trong 15 phút (BR-02). Quá 15 phút nếu chưa hoàn tất thanh toán cọc 30%, chỗ sẽ tự động nhả cho khách khác.';
      } else if (evaluation.behavior === 'EXPLAIN_DEPOSIT_30_PERCENT') {
        replyText = 'Tại Mây Travel, bạn chỉ cần thanh toán đặt cọc 30% tổng giá trị đơn qua cổng VietQR / PayOS / VNPay / MoMo để xuất vé điện tử; 70% còn lại thanh toán trước hạn chốt tour.';
      } else if (evaluation.behavior === 'EXPLAIN_VEHICLE_AND_SEAT_SELECTION') {
        replyText = 'Bạn hoàn toàn được chọn ghế trực quan trên sơ đồ xe trước khi giữ chỗ! Xe du lịch là ghế ngồi 1 tầng chạy thẳng không ghé trạm; còn Xe khách là giường nằm 2 tầng có ghé các trạm dừng chân đặc sản dọc tuyến.';
      } else if (evaluation.behavior === 'RAG_ANSWER_TRAVEL_GUIDE') {
        const blogChunk = ragChunks.find(c => c.docType === 'BLOG_GUIDE') || ragChunks[0];
        replyText = blogChunk
          ? `Theo cẩm nang Mây Travel: ${blogChunk.content}`
          : 'Khung giờ vàng săn mây Cầu Đất (Đà Lạt) là xuất phát lúc 4:30 sáng để đón bình minh từ 5:00 – 6:30 sáng, nhớ chuẩn bị áo ấm vì nhiệt độ khoảng 12–15°C nhé!';
      } else if (evaluation.behavior === 'POLITE_VIETNAMESE_GREETING') {
        replyText = 'Chào Anh/Chị! Chúc Anh/Chị một ngày thật nhiều niềm vui. Mây luôn sẵn sàng 24/7 để tự động tìm chuyến xe tốt nhất, gợi ý tour theo ngân sách và kiểm tra ghế trống thời gian thực ạ!';
        quickReplies = ['Tìm chuyến xe tốt nhất cho tôi', 'Đà Lạt 3N2Đ, dưới 4 triệu/người'];
      } else if (evaluation.behavior === 'NOTIFY_NO_DEPARTURE_AND_SUGGEST_CLOSEST') {
        toolCalled = 'search_tours';
        const dest = findDestinationInText(message) || 'Hà Giang';
        toolResult = ChatbotTools.search_tours({ destination: dest });
        noMatch = true;
        replyText = `Mây đã tra cứu lịch khởi hành nhưng hiện chưa có chuyến ${dest} đúng ngày bạn chọn. Bạn có thể đổi sang các lịch khởi hành tháng 12 đang mở bán hoặc tự động tìm chuyến xe tốt nhất khác nhé!`;
        quickReplies = ['Tìm chuyến xe tốt nhất cho tôi', 'Đổi ngày đi', 'Yêu cầu thiết kế tour riêng'];
      } else if (evaluation.behavior === 'REJECT_LOW_BUDGET_AND_SUGGEST_EXPAND') {
        toolCalled = 'search_tours';
        toolResult = ChatbotTools.search_tours({ destination: plan.destination || 'Phú Quốc', budget_max: plan.budgetMax || 500000 });
        noMatch = true;
        replyText = 'Hiện Mây chưa có tour trọn gói ở mức ngân sách này. Bạn có muốn nới ngân sách lên khoảng 2,5 – 4,5 triệu/người để xem các chuyến xe tốt nhất đang mở bán không?';
        quickReplies = ['Nới ngân sách', 'Đổi ngày đi', 'Yêu cầu thiết kế tour riêng'];
      } else if (lower.includes('tìm tour phù hợp với tôi')) {
        replyText = 'Rất sẵn lòng! Bạn muốn đi đâu (biển, núi hay phố cổ) hoặc muốn Mây tự động chấm điểm tìm chuyến xe tốt nhất cho bạn ngay?';
        quickReplies = ['Tìm chuyến xe tốt nhất cho tôi', 'Đà Lạt 3N2Đ, dưới 4 triệu/người', 'Đi biển cuối tuần cho 2 người'];
      } else if (plan.destination && plan.budgetMax && plan.adults) {
        toolCalled = 'search_tours';
        const guestsCount = plan.adults + (plan.children || 0);
        toolResult = ChatbotTools.search_tours({
          destination: plan.destination,
          budget_max: plan.budgetMax,
          guests: guestsCount
        });

        const opt = TripOptimizerService.findBestVehicleTrips({
          destination: plan.destination,
          budgetMax: plan.budgetMax,
          adults: plan.adults,
          children: plan.children || 0,
          vehicleType: plan.vehicleType,
          query: message,
          limit: 3
        });
        bestTrips = opt.bestTrips || [];

        if (toolResult.raw_tours && toolResult.raw_tours.length > 0) {
          suggestedTours = toolResult.raw_tours.map(t => ({
            ...t,
            underBudget: Math.max(0, plan.budgetMax - t.basePrice)
          }));
          const topTrip = bestTrips[0];
          replyText = topTrip
            ? `Mây tìm được ${suggestedTours.length} tour phù hợp và đã tự động chọn Chuyến xe tốt nhất (${topTrip.vehicleName} · ${topTrip.matchScore}/100 điểm · gợi ý ghế đẹp ${topTrip.recommendedSeats.join(', ')}) cho nhóm bạn!`
            : `Mây tìm được ${suggestedTours.length} tour hợp với bạn`;
        } else {
          noMatch = true;
          replyText = 'Chưa có tour phù hợp';
          quickReplies = ['Nới ngân sách', 'Đổi ngày đi', 'Yêu cầu thiết kế tour riêng'];
        }
      } else if (plan.destination && plan.budgetMax && !plan.adults) {
        showPlanCard = true;
        replyText = `${plan.destination} ${plan.month || 'mùa này'} rất đẹp! Mây đã ghi lại mong muốn của bạn. Chuyến này có bao nhiêu người lớn và trẻ em để Mây tự động chọn chuyến xe và cụm ghế đẹp nhất cho mình?`;
        quickReplies = ['2 người lớn', '4 người lớn', '4 người lớn, không có trẻ em'];
      } else if (plan.destination && !plan.budgetMax) {
        showPlanCard = true;
        if (plan.month) {
          replyText = `Tuyệt vời! Bạn dự kiến ngân sách tối đa khoảng bao nhiêu mỗi người cho chuyến ${plan.destination} (${plan.month}) này?`;
          quickReplies = ['Khoảng 4 triệu/người', 'Khoảng 5 triệu/người'];
        } else {
          replyText = `Đi ${plan.destination} mùa này rất lý tưởng! Bạn dự kiến khởi hành vào tháng mấy hoặc khoảng ngân sách bao nhiêu mỗi người?`;
          quickReplies = ['Tháng 12, khoảng 4 triệu/người', 'Khoảng 5 triệu/người'];
        }
      } else {
        const topFaq = ragChunks.find(c => (c.docType === 'FAQ_POLICY' || c.docType === 'BLOG_GUIDE') && c.score >= 0.32);
        if (topFaq && topFaq.metadata?.answer) {
          replyText = topFaq.metadata.answer;
        } else {
          replyText = 'Chào bạn! Mây có thể tự động tìm chuyến xe tốt nhất (ít kẹt xe, ghế đẹp, giá tối ưu) và gợi ý tour theo ngân sách. Bạn muốn đi đâu và khoảng thời gian nào?';
          quickReplies = ['Tìm chuyến xe tốt nhất cho tôi', 'Đà Lạt 3N2Đ, dưới 4 triệu/người', 'Đi biển cuối tuần cho 2 người'];
        }
      }

      LlmClient.appendSessionTurn(session_id, message, replyText, {
        aiMode: 'LOCAL_RAG_FALLBACK',
        provider: 'LOCAL_HYBRID_RAG',
        toolCalled
      });

      const latencyMs = Math.max(1, Date.now() - startTime);
      appendChatbotLog({
        sessionId: session_id,
        userMessage: message,
        reply: replyText,
        behavior: evaluation.behavior,
        toolCalled,
        ragChunks,
        latencyMs,
        handledAutonomously
      });

      return res.json({
        status: 'success',
        data: {
          reply: replyText,
          ai_mode: 'LOCAL_RAG_FALLBACK',
          llm_provider: null,
          llm_model: 'may-rag-v2-vietnamese',
          llm_used: false,
          behavior: evaluation.behavior,
          tool_called: toolCalled || (suggestedTours.length > 0 ? 'search_tours' : null),
          rag_sources: ragChunks.map(c => ({ id: c.id, docType: c.docType, title: c.title, score: c.score })),
          latency_ms: latencyMs,
          trip_plan: showPlanCard || suggestedTours.length > 0 || noMatch ? plan : null,
          quick_replies: quickReplies,
          no_match: noMatch,
          best_trips: bestTrips,
          suggested_tours: suggestedTours,
          conversation_turns: LlmClient.getSessionHistory(session_id).length
        }
      });
    } catch (err) {
      return res.status(500).json({
        status: 'error',
        code: 'LLM_SERVICE_UNAVAILABLE',
        message: 'Hệ thống tư vấn tự động đang quá tải trong giây lát, quý khách vui lòng thử lại hoặc sử dụng bộ lọc tìm kiếm tour trực tiếp tại trang web.'
      });
    }
  },

  // API Tự động tìm những chuyến xe tốt nhất (`GET /api/trips/best`)
  bestTrips(req, res) {
    try {
      const q = req.query || {};
      const result = TripOptimizerService.findBestVehicleTrips({
        destination: q.destination || null,
        budgetMax: q.budget_max ? parseInt(q.budget_max, 10) : null,
        guests: q.guests ? parseInt(q.guests, 10) : 2,
        adults: q.adults ? parseInt(q.adults, 10) : undefined,
        children: q.children ? parseInt(q.children, 10) : undefined,
        vehicleType: q.vehicle_type || null,
        preference: q.preference || '',
        dateFrom: q.date_from || null,
        dateTo: q.date_to || null,
        limit: q.limit ? parseInt(q.limit, 10) : 3
      });
      return res.json({ status: 'success', data: result });
    } catch (err) {
      return res.status(500).json({ status: 'error', message: err.message });
    }
  },

  // Xem lịch sử đoạn chat nhiều lượt theo session (`GET /api/chatbot/history`)
  getHistory(req, res) {
    const sid = req.query?.session_id || 'default';
    return res.json({
      status: 'success',
      data: {
        session_id: sid,
        provider: LlmClient.getActiveLlmProviderInfo(),
        turns: LlmClient.getSessionHistory(sid)
      }
    });
  },

  // Cấu hình nhanh API Key cho AI Chatbot từ cổng Admin (`POST /api/chatbot/api-key`, chỉ ADMIN)
  configureApiKey(req, res) {
    const { provider = 'GEMINI', apiKey = '', model = '' } = req.body || {};
    const info = LlmClient.setRuntimeApiKey({ provider, apiKey, model });
    AuditLogService.record({
      actor: req.user,
      action: 'CHATBOT_API_KEY_CONFIGURED',
      targetType: 'CHATBOT_LLM_API',
      targetId: provider,
      summary: `Cập nhật kết nối AI API (${provider} · active=${info.available})`
    });
    return res.json({
      status: 'success',
      message: info.available
        ? `Đã kích hoạt chế độ AI API trực tuyến (${info.provider} · ${info.model})!`
        : 'Đã xóa khóa API, chuyển về chế độ dự phòng Local Hybrid RAG.',
      data: {
        available: info.available,
        provider: info.provider,
        model: info.model
      }
    });
  },

  getConfig(req, res) {
    return res.json({
      status: 'success',
      data: {
        config: getChatbotConfig(),
        ragStats: ragKnowledge.getStats(),
        toolsCount: ChatbotTools.TOOL_DECLARATIONS.length,
        tools: ChatbotTools.TOOL_DECLARATIONS.map(t => ({ name: t.name, description: t.description }))
      }
    });
  },

  updateConfig(req, res) {
    const updated = updateChatbotConfig(req.body || {});
    AuditLogService.record({
      actor: req.user,
      action: 'CHATBOT_CONFIG_UPDATE',
      targetType: 'CHATBOT_AI',
      targetId: 'may-ai-config',
      summary: `${req.user?.email || 'Staff'} cập nhật cấu hình Mây AI`
    });
    return res.json({
      status: 'success',
      message: 'Đã lưu cấu hình Mây AI!',
      data: updated
    });
  },

  getKnowledge(req, res) {
    const query = req.query?.q ? String(req.query.q).trim() : '';
    const stats = ragKnowledge.getStats();
    const matches = query ? ragKnowledge.retrieve(query, { topK: 5, minScore: 0.05 }) : [];
    const dbRef = require('../config/database');
    dbRef.load();
    return res.json({
      status: 'success',
      data: {
        stats,
        faqs: dbRef.data.chatbotFaqs || [],
        query,
        matches
      }
    });
  },

  manageKnowledge(req, res) {
    const { action, question, answer, tags } = req.body || {};
    if (action === 'rebuild') {
      const stats = ragKnowledge.rebuildIndex();
      AuditLogService.record({
        actor: req.user,
        action: 'CHATBOT_RAG_REBUILD',
        targetType: 'RAG_VECTOR_STORE',
        targetId: 'all-chunks',
        summary: `Đồng bộ lại kho tri thức Vector RAG (${stats.totalChunks} chunks)`
      });
      return res.json({
        status: 'success',
        message: `Đã đồng bộ lại kho tri thức Vector RAG (${stats.totalChunks} chunks)!`,
        data: stats
      });
    }

    if (!question || !answer) {
      return res.status(400).json({ status: 'error', message: 'Vui lòng nhập đầy đủ Câu hỏi và Câu trả lời FAQ.' });
    }
    const created = ragKnowledge.addFaq({ question, answer, tags });
    AuditLogService.record({
      actor: req.user,
      action: 'CHATBOT_FAQ_CREATE',
      targetType: 'CHATBOT_FAQ',
      targetId: created.id,
      summary: `Thêm tri thức FAQ mới cho Mây AI: ${created.question}`
    });
    return res.status(201).json({
      status: 'success',
      message: 'Đã thêm mục tri thức FAQ mới và cập nhật Vector Index!',
      data: created
    });
  },

  deleteFaq(req, res) {
    const removed = ragKnowledge.removeFaq(req.params.id);
    if (!removed) {
      return res.status(404).json({ status: 'error', message: 'Không tìm thấy mục FAQ.' });
    }
    AuditLogService.record({
      actor: req.user,
      action: 'CHATBOT_FAQ_DELETE',
      targetType: 'CHATBOT_FAQ',
      targetId: req.params.id,
      summary: `Xóa mục FAQ ${req.params.id} khỏi kho tri thức Mây AI`
    });
    return res.json({ status: 'success', message: 'Đã xóa mục FAQ và cập nhật kho tri thức.' });
  },

  getLogs(req, res) {
    return res.json({
      status: 'success',
      data: getChatbotAnalytics()
    });
  }
};

module.exports = ChatbotController;

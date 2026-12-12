/**
 * Kho Tri Thức Vector / Hybrid RAG cho Trợ lý Mây AI (TOUR-5 / WBS 3.2 - Nguyễn Đức Cường)
 * - Chuẩn hóa dữ liệu Tour nội địa, Lịch khởi hành, Lịch trình từng ngày, Trạm dừng chân,
 *   Chính sách hoàn hủy BR-03, Cẩm nang Blog và Bộ câu hỏi FAQ thành các Knowledge Chunks.
 * - Xây dựng Vector Index (TF-IDF L2-Normalized Embeddings + Cosine Similarity + Vietnamese Diacritic/Unaccented Hybrid Boost).
 * - Tự động đồng bộ lại Vector Index ngay khi dữ liệu Tour / Lịch khởi hành / FAQ thay đổi.
 */

const db = require('../config/database');
const TourModel = require('../models/tour.model');

const VIETNAMESE_STOPWORDS = new Set([
  'la', 'va', 'cua', 'co', 'cho', 'toi', 'minh', 'ban', 'em', 'anh', 'chi',
  'muon', 'di', 'duoc', 'khong', 'nhung', 'cac', 'mot', 'nay', 'do', 'thi',
  'voi', 've', 'tai', 'trong', 'ngoai', 'khi', 'neu', 'de', 'nhe', 'nha', 'a', 'oi'
]);

const DEFAULT_FAQS = [
  {
    id: 'faq-hold-15m',
    question: 'Thời hạn giữ chỗ tạm thời khi đặt tour là bao lâu?',
    answer: 'Sau khi xác nhận đặt giữ chỗ, hệ thống khóa chỗ độc quyền cho khách trong đúng 15 phút (BR-02). Quá 15 phút nếu chưa hoàn tất thanh toán cọc 30%, đơn chuyển sang HOLD_EXPIRED và tự động nhả chỗ cho khách khác.',
    tags: ['giữ chỗ', '15 phút', 'chuyển khoản', 'thời hạn', 'nhả chỗ']
  },
  {
    id: 'faq-deposit-30',
    question: 'Tỷ lệ thanh toán đặt cọc và hạn thanh toán phần còn lại như thế nào?',
    answer: 'Khách hàng chỉ cần thanh toán đặt cọc 30% tổng giá trị đơn qua cổng VietQR / PayOS / VNPay / MoMo để xác nhận vé điện tử. Phần còn lại 70% được thanh toán trước hạn chốt tour (thường 7 ngày trước ngày khởi hành).',
    tags: ['đặt cọc', '30%', '70%', 'thanh toán', 'quyết toán', 'vnpay', 'momo', 'payos']
  },
  {
    id: 'faq-child-price',
    question: 'Giá vé tour dành cho trẻ em và em bé tính như thế nào?',
    answer: 'Trẻ em từ 2 đến 11 tuổi tính khoảng 70% giá vé người lớn (có ghế ngồi riêng trên xe và suất ăn tiêu chuẩn). Em bé dưới 2 tuổi đi kèm bố mẹ được miễn phí vé tour.',
    tags: ['trẻ em', 'em bé', '5 tuổi', 'giá vé trẻ em', '70%']
  },
  {
    id: 'faq-vehicle-seat',
    question: 'Khác biệt giữa Xe du lịch và Xe khách giường nằm khi chọn ghế là gì?',
    answer: 'Mây Travel hỗ trợ chọn ghế trực quan trước khi đặt: Xe du lịch (TOUR_BUS) là ghế ngồi 1 tầng chạy thẳng không ghé trạm dừng chân; Xe khách (COACH_SLEEPER) là giường nằm 2 tầng (Tầng 1 dãy A, Tầng 2 dãy B) có ghé các trạm dừng chân đặc sản dọc tuyến.',
    tags: ['chọn ghế', 'sơ đồ ghế', 'xe du lịch', 'xe khách', 'giường nằm', 'trạm dừng chân']
  },
  {
    id: 'faq-custom-tour',
    question: 'Đoàn đông công ty đi team building hoặc muốn thiết kế lịch trình riêng thì làm sao?',
    answer: 'Với đoàn doanh nghiệp, nhóm đông (20-50+ khách) hoặc gia đình cần lịch trình riêng, khách hàng gửi Yêu cầu Tour thiết kế riêng để bộ phận Điều hành lên kịch bản Gala/Team Building và gửi báo giá cá nhân hóa trong 24 giờ.',
    tags: ['team building', '50 người', 'đoàn riêng', 'tour thiết kế riêng', 'công ty']
  },
  {
    id: 'faq-guide-eticket',
    question: 'Xem thông tin Hướng dẫn viên dẫn đoàn và mã QR vé điện tử ở đâu?',
    answer: 'Sau khi đăng nhập tài khoản khách hàng, vào mục "Đơn của tôi" -> chọn đơn đặt tour để xem Vé điện tử QR, họ tên & số điện thoại Hướng dẫn viên phụ trách, thông tin biển số xe, bến đón và bản đồ giao thông 3 màu.',
    tags: ['hướng dẫn viên', 'vé điện tử', 'qr', 'đơn của tôi', 'bản đồ']
  },
  {
    id: 'faq-company-cancel',
    question: 'Nếu chuyến đi không đủ số khách tối thiểu để khởi hành thì quyền lợi của khách ra sao?',
    answer: 'Theo quy tắc BR-03, nếu tour không đủ khách tối thiểu (min_seats), công ty thông báo trước hạn chốt tour và khách được chọn 1 trong 3 phương án: (1) Hoàn 100% toàn bộ tiền đã nộp, (2) Dời sang ngày khởi hành khác cùng tour miễn phụ phí, hoặc (3) Chuyển sang tour tương đương.',
    tags: ['không đủ khách', 'công ty hủy', 'hoàn 100%', 'dời ngày', 'khách tối thiểu']
  }
];

function removeVietnameseTones(str = '') {
  return String(str)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

function tokenizeVietnamese(text = '') {
  const lower = String(text || '').toLowerCase();
  const unaccented = removeVietnameseTones(lower);

  const rawWords = unaccented
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length >= 2 && !VIETNAMESE_STOPWORDS.has(w));

  const tokens = [...rawWords];
  // Bổ sung bigrams để bắt chính xác địa danh & cụm từ tiếng Việt ("da_lat", "phu_quoc", "long_thanh", "hoan_tien", "may_bay")
  for (let i = 0; i < rawWords.length - 1; i++) {
    tokens.push(`${rawWords[i]}_${rawWords[i + 1]}`);
  }
  return tokens;
}

class RagKnowledgeService {
  constructor() {
    this.chunks = [];
    this.idf = new Map();
    this.lastSignature = '';
    this.lastBuiltAt = null;
  }

  ensureSeedFaqs() {
    db.load();
    if (!Array.isArray(db.data.chatbotFaqs) || db.data.chatbotFaqs.length === 0) {
      db.data.chatbotFaqs = DEFAULT_FAQS.map(item => ({
        ...item,
        createdAt: new Date().toISOString()
      }));
      db.save();
    }
    return db.data.chatbotFaqs;
  }

  computeDataSignature() {
    db.load();
    const tLen = (db.data.tours || []).length;
    const dLen = (db.data.departures || []).length;
    const bLen = (db.data.bookings || []).length;
    const fLen = (db.data.chatbotFaqs || []).length;
    const pLen = (db.data.refundPolicies || []).length;
    const blogLen = (db.data.blogPosts || []).length;
    const latestTourUpdate = (db.data.tours || []).map(t => t.updatedAt || t.createdAt || '').join('|');
    const latestBookingState = (db.data.bookings || []).map(b => `${b.id}:${b.status}`).join('|');
    return `${tLen}:${dLen}:${bLen}:${fLen}:${pLen}:${blogLen}:${latestTourUpdate}:${latestBookingState}`;
  }

  ensureFreshIndex() {
    this.ensureSeedFaqs();
    const sig = this.computeDataSignature();
    if (sig !== this.lastSignature || this.chunks.length === 0) {
      this.rebuildIndex();
    }
  }

  rebuildIndex() {
    this.ensureSeedFaqs();
    const tours = TourModel.findAll({});
    const docs = [];

    // 1. Chuẩn hóa từng Tour + Lịch khởi hành + Lịch trình + Trạm dừng chân
    for (const tour of tours) {
      const depSummaries = (tour.departures || []).map(d => {
        const dateStr = new Date(d.departureDate).toLocaleDateString('vi-VN');
        return `Ngày ${dateStr} (mã lịch ${d.id}, giá NL ${Number(d.adultPrice).toLocaleString('vi-VN')}đ, TE ${Number(d.childPrice || 0).toLocaleString('vi-VN')}đ, còn ${d.availableSeats}/${d.maxSeats} chỗ${d.vehicleName ? `, xe ${d.vehicleName}` : ''}${d.stationName ? `, đón tại ${d.stationName}` : ''})`;
      });

      docs.push({
        id: `rag-tour-${tour.id}`,
        docType: 'TOUR_OVERVIEW',
        tourId: tour.id,
        destination: tour.destination,
        title: `${tour.name} (${tour.durationDays} ngày ${tour.durationNights} đêm - ${tour.destination})`,
        content: [
          `Tour: ${tour.name} (Mã: ${tour.code || tour.id}). Điểm đến: ${tour.destination}. Danh mục: ${tour.category || 'Khám phá'}.`,
          `Thời lượng: ${tour.durationDays} ngày ${tour.durationNights} đêm, khởi hành từ ${tour.departureCity || 'TP.HCM'}.`,
          `Giá cơ bản từ: ${Number(tour.basePrice).toLocaleString('vi-VN')}đ/khách. Tổng chỗ trống hiện tại: ${tour.totalAvailableSeats} chỗ.`,
          `Mô tả: ${tour.description || ''}`,
          `Dịch vụ bao gồm: ${(tour.included || []).join(', ')}.`,
          `Chưa bao gồm: ${(tour.excluded || []).join(', ')}.`,
          depSummaries.length > 0
            ? `Lịch khởi hành đang mở: ${depSummaries.join('; ')}.`
            : 'Hiện chưa có lịch khởi hành mới đang mở.'
        ].join(' '),
        metadata: {
          tourId: tour.id,
          tourName: tour.name,
          destination: tour.destination,
          basePrice: tour.basePrice,
          durationDays: tour.durationDays,
          totalAvailableSeats: tour.totalAvailableSeats
        }
      });

      if (Array.isArray(tour.itinerary) && tour.itinerary.length > 0) {
        const itineraryText = tour.itinerary
          .map(it => `Ngày ${it.day}: ${it.title}${it.subtitle ? ` (${it.subtitle})` : ''}${it.details ? ` - ${it.details}` : ''}`)
          .join('. ');
        docs.push({
          id: `rag-itin-${tour.id}`,
          docType: 'TOUR_ITINERARY',
          tourId: tour.id,
          destination: tour.destination,
          title: `Lịch trình chi tiết ${tour.name}`,
          content: `Lịch trình từng ngày của tour ${tour.name} (${tour.destination} ${tour.durationDays}N${tour.durationNights}Đ): ${itineraryText}. Bao gồm: ${(tour.included || []).join(', ')}. Không bao gồm: ${(tour.excluded || []).join(', ')}.`,
          metadata: {
            tourId: tour.id,
            tourName: tour.name,
            destination: tour.destination,
            itinerary: tour.itinerary
          }
        });
      }

      const stops = tour.routeMap?.stops || [];
      for (const stop of stops) {
        const bestSellerText = (stop.bestSellers || [])
          .map(bs => typeof bs === 'string' ? bs : `${bs.name}${bs.price ? ` (${bs.price})` : ''}`)
          .join(', ');
        docs.push({
          id: `rag-stop-${tour.id}-${stop.id || removeVietnameseTones(stop.name).replace(/\s+/g, '-')}`,
          docType: 'ROUTE_REST_STOP',
          tourId: tour.id,
          destination: tour.destination,
          title: `${stop.name} — Tuyến ${tour.name}`,
          content: [
            `Trạm dừng chân ${stop.name} trên tuyến ${tour.name} (${tour.routeMap?.origin?.name || ''} -> ${tour.routeMap?.destination?.name || tour.destination}).`,
            stop.stopTime ? `Giờ ghé dự kiến: ${stop.stopTime} (dừng khoảng ${stop.durationMinutes || 25} phút).` : '',
            stop.history ? `Lịch sử hình thành: ${stop.history}` : '',
            Array.isArray(stop.specialties) && stop.specialties.length > 0 ? `Đặc sản nổi bật: ${stop.specialties.join(', ')}.` : '',
            bestSellerText ? `Mặt hàng bán chạy: ${bestSellerText}.` : ''
          ].filter(Boolean).join(' '),
          metadata: {
            tourId: tour.id,
            tourName: tour.name,
            stopName: stop.name,
            specialties: stop.specialties || [],
            bestSellers: stop.bestSellers || [],
            history: stop.history || ''
          }
        });
      }
    }

    // 2. Chính sách hoàn hủy BR-03 từ CSDL
    const policies = db.data.refundPolicies || [];
    if (policies.length > 0) {
      const policyLines = policies
        .map(p => `- Từ ${p.minDaysBeforeDeparture} đến ${p.maxDaysBeforeDeparture} ngày trước khởi hành: Hoàn ${p.refundPercentage}% (${p.description})`)
        .join('\n');
      docs.push({
        id: 'rag-refund-policy-br03',
        docType: 'REFUND_POLICY',
        tourId: null,
        destination: null,
        title: 'Chính sách Hủy Tour & Tỷ lệ Hoàn Tiền (BR-03)',
        content: `Quy định hủy tour và hoàn tiền chính thức của Mây Travel (BR-03): ${policyLines}. Trường hợp công ty hủy do không đủ số khách tối thiểu: hoàn 100% hoặc dời ngày miễn phí.`,
        metadata: { policies }
      });
    }

    // 3. Cẩm nang Blog du lịch
    for (const post of db.data.blogPosts || []) {
      if (post.status && post.status !== 'Xuất bản') continue;
      const bodyTxt = Array.isArray(post.content)
        ? post.content.map(s => `${s.heading || ''} ${s.body || ''}`).join(' ')
        : String(post.content || '');
      docs.push({
        id: `rag-blog-${post.id}`,
        docType: 'BLOG_GUIDE',
        tourId: post.tourId || null,
        destination: null,
        title: `Cẩm nang: ${post.title}`,
        content: `${post.title}. ${post.summary || ''} ${bodyTxt} ${post.tip ? `Mẹo hữu ích: ${post.tip}` : ''}`,
        metadata: { blogId: post.id, tourId: post.tourId || null, tip: post.tip || '' }
      });
    }

    // 4. Bộ FAQ chuẩn & FAQ do Điều hành/Admin bổ sung
    for (const faq of db.data.chatbotFaqs || []) {
      docs.push({
        id: `rag-faq-${faq.id}`,
        docType: 'FAQ_POLICY',
        tourId: null,
        destination: null,
        title: faq.question,
        content: `Hỏi: ${faq.question} Đáp: ${faq.answer} Từ khóa: ${(faq.tags || []).join(', ')}`,
        metadata: { faqId: faq.id, answer: faq.answer, question: faq.question }
      });
    }

    // 5. Tính toán IDF & Vector TF-IDF chuẩn hóa L2 (Cosine Vector Store)
    const docFreq = new Map();
    const tokenizedDocs = docs.map(doc => {
      const tokens = tokenizeVietnamese(`${doc.title} ${doc.destination || ''} ${doc.content}`);
      const tf = new Map();
      for (const tok of tokens) {
        tf.set(tok, (tf.get(tok) || 0) + 1);
      }
      for (const uniqueTok of tf.keys()) {
        docFreq.set(uniqueTok, (docFreq.get(uniqueTok) || 0) + 1);
      }
      return { doc, tf, tokenCount: Math.max(1, tokens.length) };
    });

    const N = Math.max(1, tokenizedDocs.length);
    const nextIdf = new Map();
    for (const [term, df] of docFreq.entries()) {
      nextIdf.set(term, Math.log(1 + N / (1 + df)) + 1);
    }

    this.chunks = tokenizedDocs.map(({ doc, tf, tokenCount }) => {
      const vec = new Map();
      let sumSq = 0;
      for (const [term, count] of tf.entries()) {
        const idfVal = nextIdf.get(term) || 1;
        const weight = (count / tokenCount) * idfVal;
        vec.set(term, weight);
        sumSq += weight * weight;
      }
      const norm = Math.sqrt(sumSq) || 1;
      return {
        ...doc,
        vector: vec,
        norm
      };
    });

    this.idf = nextIdf;
    this.lastSignature = this.computeDataSignature();
    this.lastBuiltAt = new Date().toISOString();
    return this.getStats();
  }

  retrieve(query, { topK = 4, docType = null, minScore = 0.08 } = {}) {
    this.ensureFreshIndex();
    const qTokens = tokenizeVietnamese(query);
    if (qTokens.length === 0) return [];

    const qTf = new Map();
    for (const t of qTokens) {
      qTf.set(t, (qTf.get(t) || 0) + 1);
    }
    const qVec = new Map();
    let qSq = 0;
    for (const [term, count] of qTf.entries()) {
      const idfVal = this.idf.get(term) || 1.2;
      const w = (count / qTokens.length) * idfVal;
      qVec.set(term, w);
      qSq += w * w;
    }
    const qNorm = Math.sqrt(qSq) || 1;
    const unaccentedQuery = removeVietnameseTones(String(query || '').toLowerCase());

    const scored = [];
    for (const chunk of this.chunks) {
      if (docType && chunk.docType !== docType) continue;

      let dot = 0;
      for (const [term, qWeight] of qVec.entries()) {
        const dWeight = chunk.vector.get(term);
        if (dWeight) dot += qWeight * dWeight;
      }
      let score = dot / (qNorm * chunk.norm);

      // Hybrid Entity Boost (điểm đến hoặc tên trạm dừng khớp chính xác)
      if (chunk.destination) {
        const destNorm = removeVietnameseTones(chunk.destination.toLowerCase());
        if (unaccentedQuery.includes(destNorm)) {
          score += 0.18;
        }
      }
      if (chunk.docType === 'ROUTE_REST_STOP' && chunk.metadata?.stopName) {
        const stopNorm = removeVietnameseTones(chunk.metadata.stopName.toLowerCase());
        if (
          unaccentedQuery.includes('long thanh') && stopNorm.includes('long thanh') ||
          unaccentedQuery.includes('tram dung') ||
          unaccentedQuery.includes('dac san')
        ) {
          if (stopNorm.split(/\s+/).some(w => w.length > 3 && unaccentedQuery.includes(w))) {
            score += 0.35;
          }
        }
      }

      if (score >= minScore) {
        scored.push({
          id: chunk.id,
          docType: chunk.docType,
          tourId: chunk.tourId,
          destination: chunk.destination,
          title: chunk.title,
          content: chunk.content,
          metadata: chunk.metadata,
          score: Number(score.toFixed(4))
        });
      }
    }

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, topK);
  }

  addFaq({ question, answer, tags = [] }) {
    this.ensureSeedFaqs();
    const item = {
      id: `faq-${Date.now()}`,
      question: String(question || '').trim(),
      answer: String(answer || '').trim(),
      tags: Array.isArray(tags)
        ? tags
        : String(tags || '').split(',').map(s => s.trim()).filter(Boolean),
      createdAt: new Date().toISOString()
    };
    db.data.chatbotFaqs.unshift(item);
    db.save();
    this.rebuildIndex();
    return item;
  }

  removeFaq(faqId) {
    this.ensureSeedFaqs();
    const before = db.data.chatbotFaqs.length;
    db.data.chatbotFaqs = db.data.chatbotFaqs.filter(f => f.id !== faqId);
    if (db.data.chatbotFaqs.length !== before) {
      db.save();
      this.rebuildIndex();
      return true;
    }
    return false;
  }

  getStats() {
    this.ensureFreshIndex();
    const byType = {};
    for (const c of this.chunks) {
      byType[c.docType] = (byType[c.docType] || 0) + 1;
    }
    return {
      engine: 'Hybrid TF-IDF Vector Store + Cosine Similarity (Vietnamese Bi-gram Index)',
      totalChunks: this.chunks.length,
      vocabularySize: this.idf.size,
      byType,
      faqsCount: (db.data.chatbotFaqs || []).length,
      lastBuiltAt: this.lastBuiltAt
    };
  }
}

const ragKnowledgeService = new RagKnowledgeService();

module.exports = ragKnowledgeService;

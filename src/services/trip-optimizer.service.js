/**
 * Dịch Vụ Tự Động Tìm & Xếp Hạng Những Chuyến Xe Tốt Nhất (Best Vehicle Trip Optimizer)
 * Phụ trách (Tech Lead / AI & API): Nguyễn Đức Cường
 *
 * Giải thuật chấm điểm đa tiêu chí ( thang điểm 100 ) trên toàn bộ các chuyến xe (Departures):
 *  1. Giao thông & Lộ trình (25đ): Phân tích các chặng CLEAR / MODERATE / JAM trên tuyến cố định, ưu tiên ít kẹt xe & độ trễ thấp.
 *  2. Tối ưu Giá & Ngân sách (25đ): So sánh giá vé với ngân sách khách hàng, tối ưu chi phí tiết kiệm.
 *  3. Chất lượng Xe & Tự động chọn Ghế đẹp (25đ): Ưu tiên Limousine/VIP, đúng loại xe (Xe du lịch chạy thẳng vs Xe khách giường nằm có trạm) và tự động tìm cặp ghế đẹp tầng 1 / dãy đầu còn trống.
 *  4. Độ tin cậy khởi hành & HDV (25đ): Ưu tiên chuyến đã đủ khách tối thiểu (minSeats - chắc chắn chạy) và có HDV đánh giá cao.
 */

const db = require('../config/database');
const TourModel = require('../models/tour.model');
const BookingModel = require('../models/booking.model');

function stripTones(str = '') {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

function evaluateRouteTraffic(routeMap) {
  const segments = routeMap?.trafficSegments || [];
  if (!Array.isArray(segments) || segments.length === 0) {
    return {
      trafficScore: 21,
      totalDelayMinutes: 0,
      clearCount: 1,
      moderateCount: 0,
      jamCount: 0,
      statusBadge: 'Lộ trình thông thoáng',
      statusLevel: 'CLEAR'
    };
  }

  let totalDelayMinutes = 0;
  let clearCount = 0;
  let moderateCount = 0;
  let jamCount = 0;

  for (const seg of segments) {
    totalDelayMinutes += Number(seg.delayMinutes) || 0;
    if (seg.status === 'CLEAR') clearCount++;
    else if (seg.status === 'MODERATE') moderateCount++;
    else if (seg.status === 'JAM') jamCount++;
  }

  const penalty = Math.min(17, jamCount * 4 + moderateCount * 1.5 + totalDelayMinutes * 0.35);
  const trafficScore = Math.max(8, Math.round(25 - penalty));

  let statusBadge = 'Thông thoáng · Đúng giờ';
  let statusLevel = 'CLEAR';
  if (jamCount > 0 && totalDelayMinutes >= 15) {
    statusBadge = `1 chặng đông cửa ngõ (+${totalDelayMinutes}p), cao tốc thông thoáng`;
    statusLevel = 'MODERATE';
  } else if (moderateCount > 0) {
    statusBadge = `Lưu thông ổn định${totalDelayMinutes > 0 ? ` (+${totalDelayMinutes}p)` : ''}`;
    statusLevel = 'CLEAR';
  }

  return {
    trafficScore,
    totalDelayMinutes,
    clearCount,
    moderateCount,
    jamCount,
    statusBadge,
    statusLevel
  };
}

function pickBestAvailableSeats(seatMap, guestsCount = 2) {
  if (!seatMap || !Array.isArray(seatMap.decks)) return [];
  const occupied = new Set((seatMap.occupiedSeats || []).map(s => String(s).toUpperCase()));
  const count = Math.max(1, Number(guestsCount) || 2);

  // Ưu tiên Tầng 1 / Khoang ghế đầu (A01 -> A10) vì êm ái, ít say xe nhất
  const allSeatsOrdered = seatMap.decks.flatMap(d => d.seats || []);
  const freeSeats = allSeatsOrdered.filter(s => !occupied.has(String(s).toUpperCase()));

  // Tìm cụm ghế liền kề nhau trên cùng một dãy/tầng nếu có
  for (const deck of seatMap.decks) {
    const deckFree = (deck.seats || []).filter(s => !occupied.has(String(s).toUpperCase()));
    if (deckFree.length >= count) {
      for (let i = 0; i <= deckFree.length - count; i++) {
        const slice = deckFree.slice(i, i + count);
        const nums = slice.map(s => parseInt(String(s).replace(/\D/g, ''), 10));
        const isConsecutive = nums.every((n, idx) => idx === 0 || n === nums[idx - 1] + 1);
        if (isConsecutive) return slice;
      }
      return deckFree.slice(0, count);
    }
  }

  return freeSeats.slice(0, count);
}

function inferPreferredVehicleType(criteria = {}) {
  if (criteria.vehicleType === 'TOUR_BUS' || criteria.vehicleType === 'COACH_SLEEPER') {
    return criteria.vehicleType;
  }
  const note = stripTones(criteria.preference || criteria.query || '');
  if (note.includes('chay thang') || note.includes('khong ghe tram') || note.includes('xe du lich') || note.includes('nhanh')) {
    return 'TOUR_BUS';
  }
  if (note.includes('giuong nam') || note.includes('xe khach') || note.includes('tram dung')) {
    return 'COACH_SLEEPER';
  }
  return null;
}

const TripOptimizerService = {
  /**
   * Tự động tìm và xếp hạng Top các chuyến xe tốt nhất phù hợp nhu cầu khách hàng
   */
  findBestVehicleTrips(criteria = {}) {
    db.load();
    const guests = Math.max(1, (Number(criteria.adults) || Number(criteria.guests) || 2) + (Number(criteria.children) || 0));
    const budgetMax = criteria.budgetMax ? Number(criteria.budgetMax) : null;
    const preferredVType = inferPreferredVehicleType(criteria);
    const destFilter = criteria.destination ? stripTones(criteria.destination) : null;
    const limit = Math.min(Math.max(1, Number(criteria.limit) || 3), 6);

    const allTours = TourModel.findAll({ onlyAvailable: true });
    let candidateTours = allTours;

    if (destFilter && destFilter !== 'tat ca') {
      candidateTours = allTours.filter(
        t =>
          stripTones(t.destination).includes(destFilter) ||
          stripTones(t.name).includes(destFilter)
      );
    }

    const candidates = [];

    for (const tour of candidateTours) {
      const traffic = evaluateRouteTraffic(tour.routeMap);

      for (const dep of tour.departures || []) {
        if (dep.availableSeats < guests) continue;
        if (budgetMax && dep.adultPrice > budgetMax) continue;

        if (criteria.dateFrom) {
          const fromTs = new Date(criteria.dateFrom).getTime();
          if (!isNaN(fromTs) && new Date(dep.departureDate).getTime() < fromTs) continue;
        }
        if (criteria.dateTo) {
          const toTs = new Date(criteria.dateTo).getTime() + 86399999;
          if (!isNaN(toTs) && new Date(dep.departureDate).getTime() > toTs) continue;
        }

        // Xác định loại xe tối ưu cho chuyến này
        const rawVName = (dep.vehicleName || '').toLowerCase();
        const naturalVType = rawVName.includes('giường') ? 'COACH_SLEEPER' : (preferredVType || 'TOUR_BUS');
        const effectiveVType = preferredVType || naturalVType;
        const seatMap = BookingModel.getDepartureSeatMap(dep.id, effectiveVType);
        const recommendedSeats = pickBestAvailableSeats(seatMap, guests);

        // 1. Điểm giá & tiết kiệm ngân sách (25đ)
        const refBudget = budgetMax || 5000000;
        const savings = Math.max(0, refBudget - dep.adultPrice);
        const priceRatio = Math.min(1, savings / Math.max(1, refBudget * 0.4));
        const priceScore = Math.round(17 + priceRatio * 8);

        // 2. Điểm tiện nghi xe & ghế đẹp (25đ)
        let comfortScore = 18;
        if (rawVName.includes('limousine') || rawVName.includes('vip') || rawVName.includes('universe')) {
          comfortScore += 4;
        }
        if (recommendedSeats.length === guests && recommendedSeats.every(s => s.startsWith('A'))) {
          comfortScore += 3; // Còn nguyên cụm ghế đẹp tầng 1 / khoang A
        }
        comfortScore = Math.min(25, comfortScore);

        // 3. Điểm tin cậy khởi hành & HDV (25đ)
        const projectedBooked = (dep.bookedSeats || 0) + guests;
        const isGuaranteed = projectedBooked >= (dep.minSeats || 6);
        const assign = (db.data.guideAssignments || []).find(a => a.departureId === dep.id);
        const guide = assign ? (db.data.guides || []).find(g => g.id === assign.guideId) : null;
        const tourRating = Number(tour.rating) || 4.8;
        const guideRating = guide ? Number(guide.rating) || 4.8 : 4.6;
        let reliabilityScore = Math.round((tourRating / 5) * 14 + (isGuaranteed ? 7 : 3) + (guide ? (guideRating / 5) * 4 : 1));
        reliabilityScore = Math.min(25, reliabilityScore);

        const matchScore = Math.min(99, traffic.trafficScore + priceScore + comfortScore + reliabilityScore);

        // Sinh danh sách lý do thuyết phục vì sao chuyến xe này được AI chọn là tốt nhất
        const reasons = [];
        const vTitle = seatMap?.vehicleName || dep.vehicleName || 'Xe Limousine Mây Travel';
        if (effectiveVType === 'TOUR_BUS') {
          reasons.push(`${vTitle} · Chạy thẳng không ghé trạm, tối ưu thời gian di chuyển`);
        } else {
          const stopNames = (tour.routeMap?.stops || []).map(s => s.shortName || s.name).slice(0, 2);
          reasons.push(
            `${vTitle} · Giường nằm êm ái${stopNames.length ? `, có ghé ${stopNames.join(', ')}` : ''}`
          );
        }
        if (recommendedSeats.length > 0) {
          reasons.push(`Tự động giữ cụm ghế đẹp liền kề còn trống: ${recommendedSeats.join(', ')}`);
        }
        reasons.push(`Giao thông tuyến cố định: ${traffic.statusBadge}`);
        if (budgetMax && savings > 0) {
          reasons.push(`Tiết kiệm ${savings.toLocaleString('vi-VN')}đ/khách so với mức ngân sách của bạn`);
        }
        if (isGuaranteed) {
          reasons.push(`Đã đạt mốc khách khởi hành (${projectedBooked}/${dep.maxSeats} chỗ)${guide ? ` · HDV ${guide.fullName} (${guideRating}★)` : ''}`);
        }

        candidates.push({
          departureId: dep.id,
          departureCode: dep.code,
          tourId: tour.id,
          tourCode: tour.code,
          tourName: tour.name,
          destination: tour.destination,
          duration: `${tour.durationDays}N${tour.durationNights}Đ`,
          durationDays: tour.durationDays,
          durationNights: tour.durationNights,
          featuredImage: tour.featuredImage,
          departureDate: dep.departureDate,
          returnDate: dep.returnDate,
          departureTime: seatMap?.departureTime || dep.departureTime || '06:30',
          estimatedArrivalTime: seatMap?.estimatedArrivalTime || dep.estimatedArrivalTime || '13:00',
          vehicleType: effectiveVType,
          vehicleTypeLabel: seatMap?.vehicleTypeLabel || '',
          vehicleName: vTitle,
          vehicleCode: seatMap?.vehicleCode || dep.vehicleCode || dep.code,
          stationName: seatMap?.stationName || dep.stationName || dep.pickupPoint || 'Điểm đón trung tâm',
          dropoffStation: seatMap?.dropoffStation || dep.dropoffStation || tour.destination,
          hasRestStops: effectiveVType === 'COACH_SLEEPER',
          adultPrice: dep.adultPrice,
          childPrice: dep.childPrice || Math.round(dep.adultPrice * 0.7),
          availableSeats: dep.availableSeats,
          maxSeats: dep.maxSeats,
          recommendedSeats,
          requestedGuests: guests,
          isGuaranteedDeparture: isGuaranteed,
          guideName: guide?.fullName || null,
          guideRating: guide ? guideRating : null,
          trafficSummary: traffic,
          scoreBreakdown: {
            trafficScore: traffic.trafficScore,
            priceScore,
            comfortScore,
            reliabilityScore
          },
          matchScore,
          reasons
        });
      }
    }

    candidates.sort((a, b) => {
      if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
      return a.adultPrice - b.adultPrice;
    });

    const topTrips = candidates.slice(0, limit).map((item, idx) => ({
      rank: idx + 1,
      badge: idx === 0 ? 'CHUYẾN XE TỐT NHẤT' : idx === 1 ? 'TỐI ƯU GIÁ & GHẾ' : 'LỰA CHỌN ĐÁNG CÂN NHẮC',
      ...item
    }));

    return {
      totalCandidatesEvaluated: candidates.length,
      criteriaApplied: {
        destination: criteria.destination || 'Tất cả điểm đến',
        guests,
        budgetMax,
        preferredVehicleType: preferredVType || 'Tự động tối ưu'
      },
      bestTrips: topTrips
    };
  }
};

module.exports = TripOptimizerService;

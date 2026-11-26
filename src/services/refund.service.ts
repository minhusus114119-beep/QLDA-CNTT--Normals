/**
 * Dịch vụ tính toán hoàn tiền khi hủy tour theo BR-03
 */
export interface RefundResult {
  refundAmount: number;
  refundPercentage: number;
  reason: string;
}

export function calculateRefund(
  departureDate: Date,
  cancellationDate: Date,
  totalPaidAmount: number,
  isCancelledByOperator: boolean = false,
  gatewayFee: number = 0
): RefundResult {
  // 1. Công ty hủy do không đủ khách tối thiểu -> Hoàn 100% không trừ phí
  if (isCancelledByOperator) {
    return {
      refundAmount: totalPaidAmount,
      refundPercentage: 100,
      reason: 'Công ty hủy do không đủ số khách tối thiểu để khởi hành'
    };
  }

  // 2. Tính số ngày trước ngày khởi hành
  const diffTime = departureDate.getTime() - cancellationDate.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  if (diffDays > 15) {
    return {
      refundAmount: Math.max(0, totalPaidAmount - gatewayFee),
      refundPercentage: 100,
      reason: 'Hủy trước trên 15 ngày: Hoàn 100% trừ phí cổng thanh toán'
    };
  } else if (diffDays >= 8 && diffDays <= 15) {
    return {
      refundAmount: Math.round(totalPaidAmount * 0.7),
      refundPercentage: 70,
      reason: 'Hủy từ 8 đến 15 ngày trước ngày đi: Hoàn 70%'
    };
  } else if (diffDays >= 3 && diffDays <= 7) {
    return {
      refundAmount: Math.round(totalPaidAmount * 0.3),
      refundPercentage: 30,
      reason: 'Hủy từ 3 đến 7 ngày trước ngày đi: Hoàn 30%'
    };
  } else {
    return {
      refundAmount: 0,
      refundPercentage: 0,
      reason: 'Hủy dưới 3 ngày hoặc không đến: Không hoàn lại tiền'
    };
  }
}

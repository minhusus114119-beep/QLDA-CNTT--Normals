/**
 * Dịch vụ quản lý hướng dẫn viên & phát hiện xung đột lịch trình (AC-07)
 */

export interface GuideAssignment {
  guideId: string;
  departureId: string;
  tourName: string;
  departureDate: Date;
  returnDate: Date;
}

export interface NewDepartureSchedule {
  departureDate: Date;
  returnDate: Date;
}

export interface GuideConflictResult {
  hasConflict: boolean;
  conflictingTourName?: string;
}

export function checkGuideScheduleConflict(
  existingAssignments: GuideAssignment[],
  newDeparture: NewDepartureSchedule
): GuideConflictResult {
  const newStart = newDeparture.departureDate.getTime();
  const newEnd = newDeparture.returnDate.getTime();

  for (const assignment of existingAssignments) {
    const existingStart = assignment.departureDate.getTime();
    const existingEnd = assignment.returnDate.getTime();

    // Điều kiện giao thoa khoảng thời gian: max(Start1, Start2) <= min(End1, End2)
    if (Math.max(newStart, existingStart) <= Math.min(newEnd, existingEnd)) {
      return {
        hasConflict: true,
        conflictingTourName: assignment.tourName
      };
    }
  }

  return { hasConflict: false };
}

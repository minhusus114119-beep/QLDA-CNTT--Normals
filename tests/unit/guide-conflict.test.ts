import { describe, it, expect } from 'vitest';
import { checkGuideScheduleConflict } from '../../src/services/guide.service';

/**
 * AC-07: Kiểm thử cảnh báo trùng lịch hướng dẫn viên
 */
describe('AC-07: Guide Schedule Conflict Detection', () => {
  // Lịch trình hiện tại của HDV: từ ngày 10/12/2026 đến ngày 14/12/2026
  const existingAssignments = [
    {
      guideId: 'guide-01',
      departureId: 'dep-existing',
      tourName: 'Khám Phá Đà Lạt 3N2Đ',
      departureDate: new Date('2026-12-10T07:00:00Z'),
      returnDate: new Date('2026-12-14T17:00:00Z')
    }
  ];

  it('Phát hiện xung đột khi chuyến mới trùng hoàn toàn trong khoảng thời gian đã có', () => {
    // Chuyến mới: 11/12 đến 13/12
    const newDeparture = {
      departureDate: new Date('2026-12-11T08:00:00Z'),
      returnDate: new Date('2026-12-13T18:00:00Z')
    };

    const conflict = checkGuideScheduleConflict(existingAssignments, newDeparture);
    expect(conflict.hasConflict).toBe(true);
    expect(conflict.conflictingTourName).toBe('Khám Phá Đà Lạt 3N2Đ');
  });

  it('Phát hiện xung đột khi ngày khởi hành mới trùng ngày kết thúc cũ', () => {
    // Chuyến mới: 14/12 đến 17/12 (trùng ngày 14/12)
    const newDeparture = {
      departureDate: new Date('2026-12-14T08:00:00Z'),
      returnDate: new Date('2026-12-17T18:00:00Z')
    };

    const conflict = checkGuideScheduleConflict(existingAssignments, newDeparture);
    expect(conflict.hasConflict).toBe(true);
  });

  it('Không phát hiện xung đột khi chuyến mới diễn ra hoàn toàn trước đó', () => {
    // Chuyến mới: 05/12 đến 09/12
    const newDeparture = {
      departureDate: new Date('2026-12-05T08:00:00Z'),
      returnDate: new Date('2026-12-09T18:00:00Z')
    };

    const conflict = checkGuideScheduleConflict(existingAssignments, newDeparture);
    expect(conflict.hasConflict).toBe(false);
  });

  it('Không phát hiện xung đột khi chuyến mới diễn ra hoàn toàn sau đó', () => {
    // Chuyến mới: 16/12 đến 20/12
    const newDeparture = {
      departureDate: new Date('2026-12-16T08:00:00Z'),
      returnDate: new Date('2026-12-20T18:00:00Z')
    };

    const conflict = checkGuideScheduleConflict(existingAssignments, newDeparture);
    expect(conflict.hasConflict).toBe(false);
  });
});

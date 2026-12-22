// Server refusals of the workshop operations screens in words an operator can act on (the server's details are English).

// A 409 INVALID_STATE is told apart only by its detail text; anything unknown keeps the shared neutral wording.
const LIFECYCLE = [
  [/folio .*finalized/i, 'LIFECYCLE_FOLIO_FINALIZED'],
  [/correction window has closed/i, 'LIFECYCLE_WINDOW_CLOSED'],
  [/Staff may reverse a check-in only/i, 'LIFECYCLE_STAFF_REVERSAL'],
  [/requires currently CHECKED_IN/i, 'LIFECYCLE_NOT_CHECKED_IN'],
  [/cancellation request was not repeated/i, 'LIFECYCLE_ALREADY_CANCELLING'],
  [/cancellation is not permitted/i, 'LIFECYCLE_FINALIZED_NO_CANCEL'],
  [/confirmed group (can resend|has a Magic Link)/i, 'LIFECYCLE_GROUP_NOT_CONFIRMED'],
];

/** The same refusal under a code that names its reason; the correlation id stays. Other errors are returned unchanged. */
export function explainLifecycle(error) {
  if (!error || error.status !== 409 || error.code !== 'INVALID_STATE') return error;
  const detail = String(error.message || error.detail || '');
  const hit = LIFECYCLE.find(([pattern]) => pattern.test(detail));
  return hit ? { status: 409, code: hit[1], correlationId: error.correlationId } : error;
}

export const lifecycleMessages = {
  vi: {
    'error.LIFECYCLE_FOLIO_FINALIZED': 'Hóa đơn của vé đã chốt thanh toán nên không hoàn tác hay đổi thành vắng được.',
    'error.LIFECYCLE_WINDOW_CLOSED': 'Đã quá hạn sửa điểm danh (24 giờ sau khi chốt ca cuối của vé).',
    'error.LIFECYCLE_STAFF_REVERSAL': 'Staff chỉ hoàn tác được check-in khi ca đang diễn ra. Hãy nhờ Manager.',
    'error.LIFECYCLE_NOT_CHECKED_IN': 'Vé không còn ở trạng thái đã check-in nên không hoàn tác được. Tải lại danh sách.',
    'error.LIFECYCLE_ALREADY_CANCELLING': 'Ca đã được yêu cầu hủy hoặc đã hủy; không gửi lại yêu cầu. Tải lại trang để xem trạng thái.',
    'error.LIFECYCLE_FINALIZED_NO_CANCEL': 'Ca đã chốt điểm danh nên không hủy được.',
    'error.LIFECYCLE_GROUP_NOT_CONFIRMED': 'Chỉ đơn đặt chỗ đã xác nhận mới có liên kết xem đặt chỗ.',
  },
  en: {
    'error.LIFECYCLE_FOLIO_FINALIZED': 'The bill of this ticket is finalized, so the check-in cannot be undone or changed to no-show.',
    'error.LIFECYCLE_WINDOW_CLOSED': 'The attendance correction window has closed (24 hours after the last session of the ticket was finalized).',
    'error.LIFECYCLE_STAFF_REVERSAL': 'Staff can undo a check-in only while the session is in progress. Ask a Manager.',
    'error.LIFECYCLE_NOT_CHECKED_IN': 'The ticket is no longer checked in, so there is nothing to undo. Reload the list.',
    'error.LIFECYCLE_ALREADY_CANCELLING': 'Cancellation was already requested or done; it is not sent again. Reload the page to see the state.',
    'error.LIFECYCLE_FINALIZED_NO_CANCEL': 'Attendance is finalized, so the session cannot be cancelled.',
    'error.LIFECYCLE_GROUP_NOT_CONFIRMED': 'Only a confirmed booking has a booking access link.',
  },
};

/** Refusals of the location, slot and session forms of the administration page. */
export const adminErrorMessages = {
  vi: {
    'error.DUPLICATE_SESSION': 'Đã có ca ở chi nhánh, ngày và khung giờ này. Chọn ngày hoặc khung giờ khác.',
    'error.SLOT_OVERLAP_CONFLICT': 'Khung giờ này trùng giờ với một khung giờ đang hoạt động của chi nhánh. Chọn giờ khác hoặc ngừng khung giờ cũ.',
    'error.VALIDATION_ERROR': 'Dữ liệu chưa hợp lệ. Kiểm tra: ca mới phải bắt đầu trong tương lai và trong vòng 365 ngày, sức chứa từ 1, chi nhánh và khung giờ đang hoạt động, giờ bắt đầu trước giờ kết thúc.',
  },
  en: {
    'error.DUPLICATE_SESSION': 'A session already exists for this location, date and slot. Choose another date or slot.',
    'error.SLOT_OVERLAP_CONFLICT': 'This time overlaps an active slot of the location. Choose another time or deactivate the old slot.',
    'error.VALIDATION_ERROR': 'The data is not valid. Check: a new session starts in the future and within 365 days, capacity is at least 1, the location and slot are active, and the start is before the end.',
  },
};

export const quotaErrorMessages = {
  vi: { 'error.VALIDATION_ERROR': 'Không đổi được hạn mức: cần có lý do, hạn mức từ 0 và ca chưa chốt điểm danh hay hủy. Tải lại trang rồi thử lại.' },
  en: { 'error.VALIDATION_ERROR': 'The quota cannot be changed: a reason is required, the quota is 0 or more, and the session must not be finalized or cancelled. Reload and try again.' },
};

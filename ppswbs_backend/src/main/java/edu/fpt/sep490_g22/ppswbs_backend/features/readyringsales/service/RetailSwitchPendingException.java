package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service;

/**
 * FR-08-081 (Session 2026-12-14): the GHTK order was cancelled for a switch to pickup but GHTK does not show the cancel
 * yet. The switch request is kept (the transaction is not rolled back) and GHTK's -1 finishes the switch.
 */
public class RetailSwitchPendingException extends RetailConflictException {
    public RetailSwitchPendingException() {
        super("RETAIL_SWITCH_PENDING", "Đã gửi yêu cầu huỷ tới GHTK nhưng GHTK chưa xác nhận. Đơn sẽ tự chuyển sang nhận tại "
            + "cửa hàng khi GHTK huỷ xong; bạn cũng có thể thử lại sau ít phút.");
    }
}

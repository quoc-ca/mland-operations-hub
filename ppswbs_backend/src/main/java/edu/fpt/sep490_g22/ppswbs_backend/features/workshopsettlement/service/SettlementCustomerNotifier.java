package edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.facade.WorkshopBookingSettlementAdapter;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.entity.SettlementRefundRequest;
import java.text.NumberFormat;
import java.util.Locale;

/**
 * Hands a customer-facing verified settlement outcome to Feature 007. The recipient is the contact email stored on the
 * direct booking; without one the notification is skipped. Runs inside the transaction that accepted the outcome, so the
 * handoff and the outcome commit together; a skipped or failed recipient lookup never affects the outcome.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class SettlementCustomerNotifier {
    static final String FINAL_PAYMENT_VERIFIED = "FINAL_PAYMENT_VERIFIED";
    static final String REFUND_VERIFIED = "REFUND_VERIFIED";
    static final String REFUND_ACCOUNT_REMINDER = "REFUND_ACCOUNT_REMINDER";

    private final SettlementNotificationHandoffService handoffs;
    private final WorkshopBookingSettlementAdapter booking;

    /** Reminds the payer that Mland still needs their account before a bank refund can move (FR-040). */
    @Transactional(propagation = Propagation.MANDATORY)
    public String notifyRefundAccountNeeded(String bookingReference, long amountVnd, String refundReference,
                                            String correlationReference) {
        return notifyVerified(bookingReference, REFUND_ACCOUNT_REMINDER, amountVnd, refundReference,
                correlationReference);
    }

    static final String REFUND_ACCOUNT_REQUEST = "REFUND_ACCOUNT_REQUEST";
    /** Frontend path that reads the token from the fragment, so it never reaches server or referrer logs. */
    static final String REFUND_ACCOUNT_PATH = "/refund-account#";

    /**
     * Template 7 (approved 2026-11-12): asks the payer for the refund account with a fresh 7-day link; a reminder on
     * day 3 or 7 uses the same content with "(nhắc lại)". The link is stored only in the email snapshot until it
     * expires, never in events, audit or logs.
     *
     * @return the notification reference, or null when the booking has no contact email
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public String notifyRefundAccountRequest(SettlementRefundRequest request, String rawLinkToken,
                                             java.time.Instant linkExpiresAt, boolean reminder,
                                             String correlationReference) {
        String recipient;
        try {
            recipient = booking.notificationRecipient(request.getBookingReference());
        } catch (RuntimeException failure) {
            log.warn("Refund-account email skipped, recipient lookup failed: refund={} exceptionType={}",
                    request.getRequestReference(), failure.getClass().getSimpleName());
            return null;
        }
        if (recipient == null || recipient.isBlank()) {
            log.info("Refund-account email skipped, booking has no contact email: refund={}",
                    request.getRequestReference());
            return null;
        }
        String amount = NumberFormat.getIntegerInstance(Locale.forLanguageTag("vi-VN")).format(request.getAmountVnd())
                + " VND";
        String order = request.getGroupReference() != null ? request.getGroupReference() : request.getBookingReference();
        String subject = "MLAND – Cung cấp tài khoản để nhận hoàn " + amount + " (đơn " + order + ")"
                + (reminder ? " (nhắc lại)" : "");
        String target = request.getBookingReference().equals(order) ? "đơn " + order : "vé " + request.getBookingReference();
        String body = "MLAND sẽ hoàn " + amount + " cho " + target + " với lý do: " + reasonLabel(request.getReason())
                + ". Vui lòng nhập ngân hàng, số tài khoản và tên chủ tài khoản tại liên kết dưới đây trong 7 ngày. "
                + "Vui lòng nhập tài khoản của chính người đã thanh toán và kiểm tra lại ngân hàng, số tài khoản, tên chủ tài khoản trước khi gửi.\n\n"
                + "Bạn cũng có thể cung cấp tại quầy MLAND.";
        return handoffs.create(request.getRequestReference(), REFUND_ACCOUNT_REQUEST, correlationReference, recipient,
                body, subject, REFUND_ACCOUNT_PATH + rawLinkToken, linkExpiresAt);
    }

    static final String BANK_REFUND_COMPLETED = "BANK_REFUND_COMPLETED";

    /**
     * The bank refund was matched against the statement and is {@code REFUNDED}: tells the payer the money was sent,
     * to which masked account and under which bank reference, as the account page promised. No link and no full
     * account number. Never throws: a failed lookup skips the email and the confirmation stands.
     *
     * @return the notification reference, or null when the booking has no contact email
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public String notifyBankRefundCompleted(SettlementRefundRequest request, String correlationReference) {
        String recipient;
        try {
            recipient = booking.notificationRecipient(request.getBookingReference());
        } catch (RuntimeException failure) {
            log.warn("Refund-completed email skipped, recipient lookup failed: refund={} exceptionType={}",
                    request.getRequestReference(), failure.getClass().getSimpleName());
            return null;
        }
        if (recipient == null || recipient.isBlank()) {
            log.info("Refund-completed email skipped, booking has no contact email: refund={}",
                    request.getRequestReference());
            return null;
        }
        String amount = vnd(request.getAmountVnd());
        String order = request.getGroupReference() != null ? request.getGroupReference() : request.getBookingReference();
        String target = request.getBookingReference().equals(order) ? "đơn " + order : "vé " + request.getBookingReference();
        String subject = "MLAND – Đã hoàn " + amount + " (đơn " + order + ")";
        StringBuilder body = new StringBuilder("MLAND đã chuyển khoản hoàn ").append(amount).append(" cho ").append(target)
                .append(" với lý do: ").append(reasonLabel(request.getReason())).append('.');
        if (request.getRecipientAccountMasked() != null && !request.getRecipientAccountMasked().isBlank()) {
            body.append(" Tiền được chuyển vào tài khoản ");
            if (request.getRecipientBankCode() != null && !request.getRecipientBankCode().isBlank()) {
                body.append(request.getRecipientBankCode().trim()).append(' ');
            }
            body.append(request.getRecipientAccountMasked().trim()).append('.');
        }
        if (request.getBankTransferReference() != null && !request.getBankTransferReference().isBlank()) {
            body.append(" Mã giao dịch ngân hàng: ").append(request.getBankTransferReference().trim()).append('.');
        }
        if (request.getConfirmedAt() != null) {
            body.append(" Thời điểm xác nhận: ").append(CANCEL_TIME.format(request.getConfirmedAt()))
                    .append(" (giờ Việt Nam).");
        }
        body.append("\n\nNếu bạn chưa nhận được tiền, vui lòng liên hệ quầy MLAND và cung cấp mã giao dịch ở trên.");
        return handoffs.create(request.getRequestReference(), BANK_REFUND_COMPLETED, correlationReference, recipient,
                body.toString(), subject, null, null);
    }

    /**
     * T159 (FR-012a): the account-link token is cleared from every stored email of this refund request once the link
     * is used or revoked (resend, return to PENDING_ACCOUNT, key replacement, counter entry, closing). The rest of the
     * payload stays for its 30 days. Nothing here logs or publishes the token.
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public void scrubRefundAccountLink(String requestReference) {
        handoffs.scrubActionLinks(requestReference, REFUND_ACCOUNT_REQUEST);
    }

    /** T159: the sweep for links that expired without being used or revoked. */
    @Transactional
    public int scrubExpiredRefundAccountLinks(java.time.Instant now) {
        return handoffs.scrubExpiredActionLinks(REFUND_ACCOUNT_REQUEST, now);
    }

    private static String reasonLabel(edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.entity.RefundReason reason) {
        if (reason == null) return "hoàn tiền";
        return switch (reason) {
            case MLAND_CANCELLATION -> "MLAND hủy buổi workshop";
            case LATE_PAYMENT_NOT_RECONFIRMED -> "thanh toán đến sau thời hạn giữ chỗ và không thể xác nhận chỗ";
            case OVERCHARGE_AFTER_FINALIZED -> "điều chỉnh khoản thu sau khi chốt hóa đơn";
            case EXCESS_OR_DUPLICATE_MONEY -> "thanh toán thừa hoặc trùng";
        };
    }

    /** @return the notification reference, or null when no notification was created. */
    @Transactional(propagation = Propagation.MANDATORY)
    public String notifyVerified(String bookingReference, String kind, long amountVnd, String settlementReference,
                                 String correlationReference) {
        String recipient;
        try {
            recipient = booking.notificationRecipient(bookingReference);
        } catch (RuntimeException failure) {
            log.warn("Settlement notification skipped, recipient lookup failed: settlementReference={} exceptionType={}",
                    settlementReference, failure.getClass().getSimpleName());
            return null;
        }
        if (recipient == null || recipient.isBlank()) {
            log.info("Settlement notification skipped, booking has no contact email: settlementReference={}",
                    settlementReference);
            return null;
        }
        return handoffs.create(settlementReference, kind, correlationReference, recipient, render(kind, amountVnd, bookingReference));
    }

    private static String render(String kind, long amountVnd, String bookingReference) {
        String amount = NumberFormat.getIntegerInstance(Locale.forLanguageTag("vi-VN")).format(amountVnd) + " VND";
        if (REFUND_ACCOUNT_REMINDER.equals(kind)) {
            return "Mland cần số tài khoản để hoàn " + amount + " cho đơn " + bookingReference
                    + ". Vui lòng mở lại liên kết trong email trước đó để điền.";
        }
        return REFUND_VERIFIED.equals(kind)
                ? "Mland đã hoàn " + amount + " cho đơn " + bookingReference + ". Số tiền sẽ về phương thức thanh toán ban đầu theo thời gian của ngân hàng."
                : "Mland đã nhận thanh toán " + amount + " cho đơn " + bookingReference + ". Cảm ơn bạn.";
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public String notifyMlandRemedyOffer(String ticketCode, String cancelledSession, String replacementSession,
                                         java.time.Instant deadline, String correlationReference) {
        String recipient;
        try {
            recipient = booking.notificationRecipient(ticketCode);
        } catch (RuntimeException failure) {
            log.warn("Mland remedy offer email skipped, recipient lookup failed: ticketCode={} ({})",
                    ticketCode, failure.getClass().getSimpleName());
            return null;
        }
        if (recipient == null || recipient.isBlank()) {
            return null;
        }
        String subject = "MLAND – Buổi workshop bị hủy, vui lòng chọn ca thay thế hoặc hoàn tiền";
        // Template 9 (T112): every valid equivalent session is listed and the buyer chooses ONE of them.
        String body = "Rất tiếc, buổi workshop của vé " + ticketCode + " bị hủy. Chúng tôi đề xuất các ca thay thế "
                + "(chọn một ca, ca phải bắt đầu ít nhất 24 giờ sau khi bạn trả lời):\n"
                + (replacementSession == null || replacementSession.isBlank()
                        ? "xem các ca còn chọn được tại liên kết bên dưới." : replacementSession) + "\n"
                + "Vui lòng trả lời trước " + (deadline == null ? "hạn ghi trên trang trả lời" : CANCEL_TIME.format(deadline))
                + " (giờ Việt Nam) để nhận ca thay thế hoặc chọn hoàn tiền: mở liên kết bên dưới "
                + "để chọn ca hoặc chọn hoàn tiền.\n"
                + (ticketRecipient(ticketCode) == null ? ""
                        : "Vé này đã được gửi cho người khác: hãy hỏi người đó đi được ca nào trước khi trả lời.\n")
                + "Nếu không trả lời trước hạn hoặc không còn ca nào chọn được, MLAND sẽ hoàn 100% số tiền đã thanh toán "
                + "cho vé này. Điểm thưởng đã dùng và lượt voucher sẽ được trả lại.";
        return handoffs.create(ticketCode, "MLAND_REMEDY_OFFER", correlationReference, recipient, body, subject,
                remedyAnswerPath(ticketCode), null);
    }

    /**
     * The buyer's answer page for a Mland remedy (T122, {@code MlandRemedyPage}). It carries no token: a Member answers
     * with the bearer and a Guest with the 003.1 buyer verification, so the link needs no expiry.
     */
    public static String remedyAnswerPath(String ticketCode) {
        return "/workshop-tickets/"
                + java.net.URLEncoder.encode(ticketCode.trim(), java.nio.charset.StandardCharsets.UTF_8)
                        .replace("+", "%20")
                + "/remedy";
    }

    /** Template 9 without a replacement (T112): no equivalent session exists, so the 100% bank refund opens at once. */
    @Transactional(propagation = Propagation.MANDATORY)
    public String notifyMlandDirectRefund(String ticketCode, String cancelledSession, String correlationReference) {
        String recipient;
        try {
            recipient = booking.notificationRecipient(ticketCode);
        } catch (RuntimeException failure) {
            log.warn("Mland direct refund email skipped, recipient lookup failed: ticketCode={} ({})",
                    ticketCode, failure.getClass().getSimpleName());
            return null;
        }
        if (recipient == null || recipient.isBlank()) {
            return null;
        }
        String subject = "MLAND – Buổi workshop bị hủy, MLAND hoàn tiền vé " + ticketCode;
        String body = "Rất tiếc, buổi workshop của vé " + ticketCode + " bị hủy và hiện chưa có ca thay thế phù hợp. "
                + "MLAND sẽ hoàn 100% số tiền đã thanh toán cho vé này bằng chuyển khoản ngân hàng. "
                + "Điểm thưởng đã dùng và lượt voucher sẽ được trả lại. "
                + "Bạn có thể tra cứu vé qua liên kết bên dưới.";
        return handoffs.create(ticketCode, "MLAND_DIRECT_REFUND", correlationReference, recipient, body, subject,
                ticketLookupPath(ticketCode), null);
    }

    /** T112, FR-043: tells the ticket's recipient (if any) the session was cancelled; only the buyer chooses. */
    @Transactional(propagation = Propagation.MANDATORY)
    public String notifyMlandRemedyRecipientOf(String ticketCode, java.time.Instant deadline,
                                               String correlationReference) {
        String recipient = ticketRecipient(ticketCode);
        if (recipient == null) return null;
        String subject = "MLAND – Thông báo buổi workshop bị hủy";
        String body = "Rất tiếc, buổi workshop của vé " + ticketCode + " đã bị hủy. Người mua vé sẽ chọn ca thay thế "
                + "hoặc nhận hoàn tiền"
                + (deadline == null ? "" : " trước " + CANCEL_TIME.format(deadline) + " (giờ Việt Nam)") + ".\n"
                + "Bạn hãy liên hệ người mua vé để thống nhất ca phù hợp với bạn. "
                + "Chúng tôi sẽ gửi email cho bạn khi có kết quả.";
        return handoffs.create(ticketCode, "MLAND_REMEDY_RECIPIENT", correlationReference, recipient, body, subject,
                null, null);
    }

    /**
     * FR-043 (owner decision 2026-12-20): the Mland cancellation ended in a refund (chosen, unanswered, or no equivalent
     * session), so the ticket's recipient, if any, is told the ticket is cancelled. The refund is the buyer's matter and
     * is not mentioned. Keyed by the remedy reference.
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public String notifyMlandRemedyTicketCancelledRecipient(String ticketCode, String remedyReference,
                                                            String correlationReference) {
        String recipient = ticketRecipient(ticketCode);
        if (recipient == null) return null;
        String subject = "MLAND – Vé " + ticketCode + " đã được hủy";
        String body = "Rất tiếc, vé " + ticketCode + " đã được hủy do buổi workshop bị hủy. "
                + "Mã QR của vé không còn dùng được để check-in. "
                + "Nếu cần thêm thông tin, bạn vui lòng liên hệ người mua vé hoặc quầy MLAND.";
        return handoffs.create(remedyReference, "MLAND_REMEDY_CANCELLED_RECIPIENT", correlationReference, recipient,
                body, subject, null, null);
    }

    /** The ticket's own recipient, or null when there is none (or the same address as the buyer) or the lookup failed. */
    private String ticketRecipient(String ticketCode) {
        try {
            String recipient = booking.ticketRecipientEmail(ticketCode);
            return recipient == null || recipient.isBlank() ? null : recipient.trim();
        } catch (RuntimeException failure) {
            log.warn("Mland remedy: ticket recipient lookup failed: ticketCode={} ({})", ticketCode,
                    failure.getClass().getSimpleName());
            return null;
        }
    }

    static final String TICKET_CHANGED = "TICKET_CHANGED";
    static final String TICKET_CHANGE_REJECTED = "TICKET_CHANGE_REJECTED";
    static final String TICKET_CHANGE_EXPIRED = "TICKET_CHANGE_EXPIRED";
    static final String RECIPIENT_SUFFIX = "_RECIPIENT";
    /** Public lookup page (no token in it), so the link needs no expiry. */
    static final String TICKET_LOOKUP_PATH = "/workshop-booking/lookup";

    private static final java.util.regex.Pattern GROUP_TICKET_CODE =
            java.util.regex.Pattern.compile("^(GRP-[A-Za-z0-9]+)-L\\d+-T\\d+$");

    /**
     * The lookup page with the booking code already filled in, so the buyer only types the email or phone. A group
     * ticket code is the group code plus its line and person; any other code gets the plain lookup page.
     */
    static String ticketLookupPath(String ticketCode) {
        java.util.regex.Matcher matcher = ticketCode == null ? null : GROUP_TICKET_CODE.matcher(ticketCode.trim());
        if (matcher == null || !matcher.matches()) return TICKET_LOOKUP_PATH;
        return TICKET_LOOKUP_PATH + "?code=" + matcher.group(1);
    }

    /**
     * Template 10 (approved 2026-11-12, owner decision 2026-11-18): "Đã đổi lịch" to the buyer's contact email and to the
     * ticket's own recipient, if any. The ticket code and QR do not change (003.2 FR-010z), so no ticket email is sent.
     * One handoff per email, keyed by the change reference. Never throws: a failed lookup skips that email.
     *
     * @return the buyer notification reference, or null when the order has no contact email
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public String notifyTicketChanged(String ticketCode, String changeReference, String oldSchedule,
                                      String newSchedule, String locationName, long priceIncreaseVnd,
                                      String correlationReference) {
        String where = locationName == null || locationName.isBlank() ? "" : " tại " + locationName.trim();
        String head = "Vé " + ticketCode + " đã chuyển từ " + oldSchedule + " sang " + newSchedule + where + ".";
        String tail = " Đây là lần đổi duy nhất của vé này. Mã vé và mã QR không đổi, bạn tiếp tục dùng QR đã có để check-in."
                + " Bạn có thể xem lại vé tại liên kết bên dưới.";
        String increase = priceIncreaseVnd > 0
                ? " Do lịch mới nằm ngoài phạm vi voucher, số tiền cần thanh toán thêm là " + vnd(priceIncreaseVnd)
                + ", thanh toán tại quầy."
                : "";
        String subject = "MLAND – Đã đổi lịch vé " + ticketCode;
        return sendTicketChangeNotices(ticketCode, changeReference, TICKET_CHANGED, subject,
                head + increase + tail, head + tail, correlationReference);
    }

    static final String MLAND_REMEDY_MOVED = "MLAND_REMEDY_MOVED";

    /**
     * FR-043 (owner decision 2026-12-20): the buyer accepted a Mland replacement session, so the buyer and the ticket's
     * own recipient, if any, are told the new schedule. Unlike {@link #notifyTicketChanged} this is not the customer's
     * one change and costs nothing extra. One handoff per email, keyed by the remedy reference; a failed lookup skips it.
     *
     * @return the buyer notification reference, or null when the order has no contact email
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public String notifyMlandRemedyMoved(String ticketCode, String remedyReference, String oldSchedule,
                                         String newSchedule, String locationName, String correlationReference) {
        String where = locationName == null || locationName.isBlank() ? "" : " tại " + locationName.trim();
        String head = "Do buổi workshop bị hủy, vé " + ticketCode + " đã chuyển từ " + oldSchedule + " sang "
                + newSchedule + where + ".";
        String buyerOnly = " Bạn không phải trả thêm tiền và lần chuyển này không tính vào lượt đổi lịch của vé.";
        String tail = " Mã vé và mã QR không đổi, bạn tiếp tục dùng QR đã có để check-in."
                + " Bạn có thể xem lại vé tại liên kết bên dưới.";
        return sendTicketChangeNotices(ticketCode, remedyReference, MLAND_REMEDY_MOVED,
                "MLAND – Lịch mới của vé " + ticketCode, head + buyerOnly + tail, head + tail, correlationReference);
    }

    /** A queued change was refused: the ticket keeps its current schedule and QR (owner decision 2026-11-18). */
    @Transactional(propagation = Propagation.MANDATORY)
    public String notifyTicketChangeRejected(String ticketCode, String requestReference, String currentSchedule,
                                             String requestedSchedule, String locationName,
                                             String correlationReference) {
        return sendUnchangedNotice(ticketCode, requestReference, TICKET_CHANGE_REJECTED, "không được chấp nhận",
                currentSchedule, requestedSchedule, locationName, correlationReference);
    }

    /** A queued change ran out of time without a decision: the ticket keeps its current schedule and QR. */
    @Transactional(propagation = Propagation.MANDATORY)
    public String notifyTicketChangeExpired(String ticketCode, String requestReference, String currentSchedule,
                                            String requestedSchedule, String locationName,
                                            String correlationReference) {
        return sendUnchangedNotice(ticketCode, requestReference, TICKET_CHANGE_EXPIRED, "đã hết hạn xử lý",
                currentSchedule, requestedSchedule, locationName, correlationReference);
    }

    private String sendUnchangedNotice(String ticketCode, String requestReference, String kind, String outcome,
                                       String currentSchedule, String requestedSchedule, String locationName,
                                       String correlationReference) {
        String where = locationName == null || locationName.isBlank() ? "" : " tại " + locationName.trim();
        String body = "Yêu cầu đổi lịch vé " + ticketCode + " sang " + requestedSchedule + where + " " + outcome + ". "
                + "Vé giữ nguyên lịch cũ: " + currentSchedule + ". Mã QR hiện tại vẫn dùng được. "
                + "Nếu cần hỗ trợ, vui lòng liên hệ quầy MLAND hoặc xem lại vé tại liên kết bên dưới.";
        String subject = "MLAND – Yêu cầu đổi lịch vé " + ticketCode + " " + outcome;
        return sendTicketChangeNotices(ticketCode, requestReference, kind, subject, body, body, correlationReference);
    }

    /** Buyer first, then the ticket's own recipient (null when none or the same address as the buyer). */
    private String sendTicketChangeNotices(String ticketCode, String reference, String kind, String subject,
                                           String buyerBody, String recipientBody, String correlationReference) {
        String buyerRef = null;
        String buyer = null;
        try {
            buyer = booking.notificationRecipient(ticketCode);
        } catch (RuntimeException failure) {
            log.warn("Ticket change email skipped for the buyer, recipient lookup failed: ticketCode={} kind={} ({})",
                    ticketCode, kind, failure.getClass().getSimpleName());
        }
        if (buyer != null && !buyer.isBlank()) {
            buyerRef = handoffs.create(reference, kind, correlationReference, buyer.trim(), buyerBody, subject,
                    ticketLookupPath(ticketCode), null);
        } else {
            log.info("Ticket change email skipped, no buyer contact email: ticketCode={} kind={}", ticketCode, kind);
        }
        String recipient = null;
        try {
            recipient = booking.ticketRecipientEmail(ticketCode);
        } catch (RuntimeException failure) {
            log.warn("Ticket change email skipped for the ticket recipient, lookup failed: ticketCode={} kind={} ({})",
                    ticketCode, kind, failure.getClass().getSimpleName());
        }
        if (recipient != null && !recipient.isBlank()
                && (buyer == null || !recipient.trim().equalsIgnoreCase(buyer.trim()))) {
            handoffs.create(reference, kind + RECIPIENT_SUFFIX, correlationReference, recipient.trim(), recipientBody,
                    subject, ticketLookupPath(ticketCode), null);
        }
        return buyerRef;
    }

    static final String TICKET_CANCELLED = "TICKET_CANCELLED";
    private static final java.time.format.DateTimeFormatter CANCEL_TIME =
            java.time.format.DateTimeFormatter.ofPattern("HH:mm dd/MM/yyyy").withZone(java.time.ZoneId.of("Asia/Ho_Chi_Minh"));

    /**
     * FR-042a (2026-11-30): one email per cancelled ticket to the buyer, and a short one to the ticket's own recipient
     * when there is one. Never throws: a failed lookup skips that email.
     *
     * @return the buyer notification reference, or null when the order has no contact email
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public String notifyTicketCancelled(String ticketCode, String cancellationReference,
                                        java.time.Instant firstSessionStart, boolean validCancellation,
                                        long pointsUsed, long pointsReturned, String correlationReference) {
        String when = firstSessionStart == null ? "" : " (buổi đầu lúc " + CANCEL_TIME.format(firstSessionStart) + ")";
        String head = "Vé " + ticketCode + when + " đã được hủy.";
        String outcome;
        if (validCancellation) {
            outcome = " Đây là hủy hợp lệ (từ 24 giờ trở lên trước buổi đầu): chỗ đã được nhả"
                    + (pointsReturned > 0 ? ", " + pointsReturned + " điểm đã dùng được hoàn lại." : ".");
        } else {
            outcome = " Đây là hủy muộn (trong vòng 24 giờ trước buổi đầu): chỗ đã được nhả"
                    + (pointsUsed > 0 ? " nhưng " + pointsUsed + " điểm đã dùng không được hoàn lại." : ", điểm không được hoàn lại.");
        }
        String money = " Khoản đã thanh toán khi đặt không được hoàn lại.";
        String buyerBody = head + outcome + money + " Bạn có thể xem lại đơn tại liên kết bên dưới.";
        String recipientBody = "Vé " + ticketCode + when + " mà bạn được gửi đã bị người mua hủy và không còn dùng để"
                + " check-in được nữa.";
        String subject = "MLAND – Đã hủy vé " + ticketCode;
        return sendTicketChangeNotices(ticketCode, cancellationReference, TICKET_CANCELLED, subject,
                buyerBody, recipientBody, correlationReference);
    }

    private static String vnd(long amountVnd) {
        return NumberFormat.getIntegerInstance(Locale.forLanguageTag("vi-VN")).format(amountVnd) + " VND";
    }
}

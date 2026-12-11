package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity;

/** Reason of a counted shop delivery failure (FR-08-062, FR-08-063) and the states where it may be recorded. */
public enum RetailDeliveryFailureReason {
    /** Three unanswered calls in one day. */
    NO_ANSWER,
    /** The customer asked to postpone after the shipper left. */
    CUSTOMER_POSTPONED,
    /** Nobody to receive the parcel on arrival. */
    CUSTOMER_ABSENT,
    /** A third customer reschedule request (two are allowed). */
    CUSTOMER_RESCHEDULED_TOO_OFTEN;

    public boolean allowedIn(RetailShipmentStatus status, int customerReschedules) {
        return switch (this) {
            case NO_ANSWER -> status == RetailShipmentStatus.SCHEDULING || status == RetailShipmentStatus.SCHEDULED
                || status == RetailShipmentStatus.OUT_FOR_DELIVERY;
            case CUSTOMER_POSTPONED, CUSTOMER_ABSENT -> status == RetailShipmentStatus.OUT_FOR_DELIVERY;
            case CUSTOMER_RESCHEDULED_TOO_OFTEN -> status == RetailShipmentStatus.SCHEDULED && customerReschedules >= 2;
        };
    }

    public String refusal() {
        return switch (this) {
            case NO_ANSWER -> "Chỉ ghi \"Không liên lạc được\" khi đơn đang chờ hẹn, đã hẹn hoặc đang giao.";
            case CUSTOMER_POSTPONED, CUSTOMER_ABSENT -> "Lý do này chỉ ghi được khi đơn đang giao.";
            case CUSTOMER_RESCHEDULED_TOO_OFTEN -> "Chỉ ghi khi khách đã dời lịch 2 lần và xin dời tiếp.";
        };
    }
}

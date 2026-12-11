package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailDeliverySlot;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZonedDateTime;

/**
 * FR-08-061: an appointment is a date from today to today + 3 days (Vietnam time) and a slot inside the delivery
 * window. {@code OFFICE_HOURS} allows only MORNING and AFTERNOON on Monday to Friday; {@code ANY_TIME} allows the
 * three slots every day. A slot that already ended today cannot be booked.
 */
final class ShopDeliveryAppointmentRules {
    static final ZoneId VIETNAM = ZoneId.of("Asia/Ho_Chi_Minh");
    static final int MAX_DAYS_AHEAD = 3;

    private ShopDeliveryAppointmentRules() { }

    static RetailDeliverySlot parseSlot(String raw) {
        if (raw == null || raw.isBlank()) {
            throw new RetailConflictException("RETAIL_APPOINTMENT_REQUIRED", "Vui lòng chọn ngày và khung giờ hẹn giao.");
        }
        try {
            return RetailDeliverySlot.valueOf(raw.strip().toUpperCase(java.util.Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            throw new RetailConflictException("RETAIL_APPOINTMENT_REQUIRED", "Khung giờ hẹn không hợp lệ.");
        }
    }

    static void requireBookable(LocalDate date, RetailDeliverySlot slot, String deliveryWindow, ZonedDateTime now) {
        if (date == null || slot == null) {
            throw new RetailConflictException("RETAIL_APPOINTMENT_REQUIRED", "Vui lòng chọn ngày và khung giờ hẹn giao.");
        }
        ZonedDateTime local = now.withZoneSameInstant(VIETNAM);
        LocalDate today = local.toLocalDate();
        if (date.isBefore(today) || date.isAfter(today.plusDays(MAX_DAYS_AHEAD))) {
            throw new RetailConflictException("RETAIL_APPOINTMENT_DATE",
                "Ngày hẹn phải từ hôm nay đến " + MAX_DAYS_AHEAD + " ngày sau.");
        }
        if ("OFFICE_HOURS".equals(deliveryWindow)) {
            boolean weekend = date.getDayOfWeek() == DayOfWeek.SATURDAY || date.getDayOfWeek() == DayOfWeek.SUNDAY;
            if (weekend || slot == RetailDeliverySlot.EVENING) {
                throw new RetailConflictException("RETAIL_APPOINTMENT_OUTSIDE_WINDOW",
                    "Khách chọn giờ hành chính: chỉ hẹn buổi sáng hoặc chiều, thứ Hai đến thứ Sáu.");
            }
        }
        if (date.equals(today) && !local.toLocalTime().isBefore(slot.end())) {
            throw new RetailConflictException("RETAIL_APPOINTMENT_PASSED", "Khung giờ này hôm nay đã qua.");
        }
    }
}

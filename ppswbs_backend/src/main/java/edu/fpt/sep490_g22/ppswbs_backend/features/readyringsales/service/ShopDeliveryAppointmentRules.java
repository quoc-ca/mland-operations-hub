package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailDeliverySlot;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;

/**
 * FR-08-061: an appointment is a date from today to today + 3 days (Vietnam time) and a slot inside the delivery
 * window. {@code OFFICE_HOURS} allows only MORNING and AFTERNOON on Monday to Friday; {@code ANY_TIME} allows the
 * three slots every day. A slot that already ended today cannot be booked.
 */
final class ShopDeliveryAppointmentRules {
    static final ZoneId VIETNAM = ZoneId.of("Asia/Ho_Chi_Minh");
    static final int MAX_DAYS_AHEAD = 3;
    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("dd/MM/yyyy");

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

    /**
     * FR-08-063 (Thinh, 2026-12-22, as the custom-order shop delivery): "Bắt đầu giao" and "Giao thành công" wait for the
     * appointment, its date and, on that date, the start of its slot (Vietnam time). A customer who wants the goods
     * earlier is a customer reschedule first (FR-08-062). A missed appointment stays deliverable.
     */
    static void requireReached(LocalDate date, RetailDeliverySlot slot, ZonedDateTime now) {
        if (date == null || slot == null) return;
        ZonedDateTime local = now.withZoneSameInstant(VIETNAM);
        LocalDate today = local.toLocalDate();
        if (today.isBefore(date)) {
            throw new RetailConflictException("RETAIL_BEFORE_APPOINTMENT",
                "Chưa đến ngày hẹn giao (" + date.format(DAY) + "). Nếu khách muốn nhận sớm, hãy dời lịch theo yêu cầu khách trước.");
        }
        if (today.equals(date) && local.toLocalTime().isBefore(slot.start())) {
            throw new RetailConflictException("RETAIL_BEFORE_APPOINTMENT",
                "Chưa đến khung giờ hẹn giao (từ " + slot.start() + "). Nếu khách muốn nhận sớm, hãy dời lịch theo yêu cầu khách trước.");
        }
    }
}

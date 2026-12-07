package edu.fpt.sep490_g22.ppswbs_backend.testsupport;

import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dao.WorkshopBookingSettingsRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.WorkshopBookingSettings;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.ApplicationArguments;
import org.springframework.stereotype.Component;

/**
 * Schemas built by Hibernate (profile {@code test}) have no Flyway seed, so the V217 row of the booking settings
 * is added once per test application context.
 */
@Component
public class BookingSettingsSeed implements ApplicationRunner {

    private final WorkshopBookingSettingsRepository settings;

    public BookingSettingsSeed(WorkshopBookingSettingsRepository settings) {
        this.settings = settings;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (!settings.existsById(WorkshopBookingSettings.SINGLETON_ID)) {
            settings.saveAndFlush(WorkshopBookingSettings.builder().id(WorkshopBookingSettings.SINGLETON_ID)
                    .lateBookingLimitMinutes(20).furthestBookingDays(90).depositPerTicketVnd(200_000L).build());
        }
    }
}

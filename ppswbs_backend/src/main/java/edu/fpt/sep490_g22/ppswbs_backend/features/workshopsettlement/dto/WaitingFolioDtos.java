package edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.dto;

import java.time.Instant;
import java.util.List;

/** 003.3 FR-066a: one page of the ticket folios waiting for an operator. */
public final class WaitingFolioDtos {

    private WaitingFolioDtos() { }

    /** COLLECT: money no collection covers yet; FINALIZE: balance 0 and nothing pending. */
    public enum WaitingWork { COLLECT, FINALIZE }

    public record WaitingFolioRow(String ticketCode, Instant firstSessionStart, Long locationId, String locationName,
                                  WaitingWork work, long amountToCollectVnd) { }

    public record LocationOption(Long id, String name) { }

    public record WaitingFolioPage(List<WaitingFolioRow> items, int page, int size, long total,
                                   List<LocationOption> locations) { }
}

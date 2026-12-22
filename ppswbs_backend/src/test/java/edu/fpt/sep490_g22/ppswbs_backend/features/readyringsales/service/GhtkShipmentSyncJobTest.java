package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.RetailShipmentRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipmentStatus;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.scheduling.annotation.Scheduled;

import java.util.Collection;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/** FR-08-084 (ST-NFR-PERF-014): the GHTK status job's cadence, batch size, order and error handling. */
class GhtkShipmentSyncJobTest {
    private final RetailShipmentRepository shipments = mock(RetailShipmentRepository.class);
    private final GhtkShipmentService ghtk = mock(GhtkShipmentService.class);
    private final GhtkQuoteProperties connection = new GhtkQuoteProperties();
    private final GhtkShipmentProperties properties = new GhtkShipmentProperties();
    private final GhtkShipmentSyncJob job = new GhtkShipmentSyncJob(shipments, ghtk, connection, properties);

    @BeforeEach
    void configured() {
        connection.setToken("test-token");
    }

    @Test
    void runsEveryFiveMinutesByDefaultAndTheDelayIsConfigurable() throws NoSuchMethodException {
        Scheduled scheduled = GhtkShipmentSyncJob.class.getMethod("process").getAnnotation(Scheduled.class);

        assertThat(scheduled.fixedDelayString()).isEqualTo("${ghtk.shipment.sync-delay-ms:300000}");
        assertThat(scheduled.initialDelayString()).isEqualTo("${ghtk.shipment.sync-delay-ms:300000}");
        assertThat(new GhtkShipmentProperties().getSyncDelayMs()).isEqualTo(300_000L);
    }

    @Test
    void readsAtMostOneHundredShipmentsPerRun() {
        when(shipments.findLiveGhtkToRead(anyCollection(), any(), any())).thenReturn(List.of("s1", "s2"));

        job.process();

        ArgumentCaptor<Pageable> page = ArgumentCaptor.forClass(Pageable.class);
        verify(shipments).findLiveGhtkToRead(eq(GhtkShipmentService.FOLLOWED), eq(RetailShipmentStatus.PREPARING), page.capture());
        assertThat(page.getValue().getPageNumber()).isZero();
        assertThat(page.getValue().getPageSize()).isEqualTo(100);
        verify(ghtk).sync("s1");
        verify(ghtk).sync("s2");
    }

    @Test
    void picksTheLeastRecentlyReadShipmentsFirst() throws NoSuchMethodException {
        Query query = RetailShipmentRepository.class
            .getMethod("findLiveGhtkToRead", Collection.class, RetailShipmentStatus.class, Pageable.class)
            .getAnnotation(Query.class);

        assertThat(query.value()).contains("order by s.ghtkSyncedAt asc nulls first, s.id asc");
    }

    @Test
    void aGhtkErrorLeavesTheShipmentForTheNextRunAndTheOthersAreStillRead() {
        when(shipments.findLiveGhtkToRead(anyCollection(), any(), any())).thenReturn(List.of("s1", "s2", "s3"));
        doThrow(new IllegalStateException("GHTK down")).when(ghtk).sync("s2");

        job.process();

        verify(ghtk).sync("s1");
        verify(ghtk).sync("s2");
        verify(ghtk).sync("s3");
    }

    @Test
    void doesNothingWithoutAGhtkToken() {
        connection.setToken(null);

        job.process();

        verifyNoInteractions(shipments);
        verify(ghtk, never()).sync(any());
    }
}

package edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.service;

import edu.fpt.sep490_g22.ppswbs_backend.designreview.application.DesignReviewException;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.dao.CustomOrderPaymentContextRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.dao.CustomOrderRefundRequestRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.domain.CustomOrderRefundRequest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CustomOrderRefundServiceTest {

    @Mock private CustomOrderRefundRequestRepository refundRepository;
    @Mock private CustomOrderPaymentContextRepository paymentContextRepository;

    private CustomOrderRefundService refundService;

    @BeforeEach
    void setUp() {
        refundService = new CustomOrderRefundService(refundRepository, paymentContextRepository);
    }

    @Test
    @DisplayName("listForManager and confirmRefunded enforce branch scope even when activeLocationIds is empty")
    void confirmRefunded_rejectsEmptyOrOutOfScopeLocationIdsAndInvalidTxCode() {
        CustomOrderRefundRequest branchTwoRefund = CustomOrderRefundRequest.builder()
                .id(10L)
                .refundReference("CREF-10")
                .customOrderId("co-1")
                .customOrderReference("CO-1")
                .locationId(2L)
                .cause("SWITCHED_TO_PICKUP")
                .refundAmountVnd(30_000L)
                .status("PENDING")
                .build();

        CurrentAccountActor emptyScopeManager = new CurrentAccountActor(
                200L, ActorRole.MANAGER, ActorStatus.ACTIVE, true, List.of());
        when(refundRepository.findAllByOrderByCreatedAtDesc()).thenReturn(List.of(branchTwoRefund));
        assertThat(refundService.listForManager(emptyScopeManager, null)).isEmpty();

        when(refundRepository.lockByIdOrReference(null, "CREF-10")).thenReturn(Optional.of(branchTwoRefund));
        assertThatThrownBy(() -> refundService.confirmRefunded(emptyScopeManager, "CREF-10", "VNP123"))
                .isInstanceOf(DesignReviewException.class)
                .satisfies(ex -> assertThat(((DesignReviewException) ex).getCode()).isEqualTo("ACCESS_DENIED"));

        CurrentAccountActor branchOneManager = new CurrentAccountActor(
                201L, ActorRole.MANAGER, ActorStatus.ACTIVE, true, List.of(1L));
        assertThatThrownBy(() -> refundService.confirmRefunded(branchOneManager, "CREF-10", "VNP123"))
                .isInstanceOf(DesignReviewException.class)
                .satisfies(ex -> assertThat(((DesignReviewException) ex).getCode()).isEqualTo("ACCESS_DENIED"));

        CurrentAccountActor branchTwoManager = new CurrentAccountActor(
                202L, ActorRole.MANAGER, ActorStatus.ACTIVE, true, List.of(2L));
        assertThatThrownBy(() -> refundService.confirmRefunded(branchTwoManager, "CREF-10", "VNP 123"))
                .isInstanceOf(DesignReviewException.class)
                .satisfies(ex -> assertThat(((DesignReviewException) ex).getCode()).isEqualTo("CUSTOM_REFUND_TX_INVALID"));

        when(refundRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        var confirmed = refundService.confirmRefunded(branchTwoManager, "CREF-10", "VNP-OK-1");
        assertThat(confirmed.getStatus()).isEqualTo("REFUNDED");
        assertThat(confirmed.getRefundTxCode()).isEqualTo("VNP-OK-1");
    }
}

package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.StaffContactFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.RetailRefundRequestRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto.RetailRefundDtos;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.GroupedCheckout;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailOrder;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailRefundCause;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailRefundRequest;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailRefundState;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

/** FR-08-071/072 (Session 2026-12-09/10): which refund is created, and who records it as refunded. */
class RetailRefundServiceTest {
    private static final long BRANCH = 5L;
    private static final Instant NOW = Instant.parse("2026-12-11T03:00:00Z");
    private final RetailRefundRequestRepository repo = mock(RetailRefundRequestRepository.class);
    private final StaffContactFacade contacts = mock(StaffContactFacade.class);
    private final RetailRefundService service = new RetailRefundService(repo, contacts, Clock.fixed(NOW, ZoneOffset.UTC));

    /** Goods 1,000,000 less 100,000 discount, plus the delivery fee; paid by VNPay. */
    private static RetailOrder paidOrder(String method, long fee) {
        var checkout = new GroupedCheckout(9L, "key", 0L, BigDecimal.valueOf(1_000_000), BigDecimal.valueOf(fee), BigDecimal.valueOf(100_000));
        ReflectionTestUtils.setField(checkout, "paymentProofRef", "VNPAY-14567890");
        ReflectionTestUtils.setField(checkout, "createdAt", Instant.parse("2026-12-10T02:00:00Z"));
        var order = new RetailOrder(checkout, BRANCH, method, BigDecimal.valueOf(1_000_000), BigDecimal.valueOf(fee), BigDecimal.valueOf(100_000));
        ReflectionTestUtils.setField(order, "id", "0f6e2c1a-0000-0000-0000-000000000001");
        order.markPaid();
        return order;
    }

    private static CurrentAccountActor actor(ActorRole role, ActorStatus status, Long... branches) {
        return new CurrentAccountActor(77L, role, status, true, List.of(branches));
    }

    private static CurrentAccountActor manager(Long... branches) {
        return actor(ActorRole.MANAGER, ActorStatus.ACTIVE, branches);
    }

    @Test
    void amountFollowsTheCauseFromTheFrozenBranchAmounts() {
        var shop = paidOrder("SHOP_DELIVERY", 30_000);
        assertThat(RetailRefundCause.INSPECTION_FAILED.amountOf(shop)).isEqualByComparingTo("930000");
        assertThat(RetailRefundCause.DELIVERY_FAILED.amountOf(shop)).isEqualByComparingTo("900000");
        assertThat(RetailRefundCause.PICKUP_NOT_COLLECTED.amountOf(shop)).isEqualByComparingTo("900000");
        assertThat(RetailRefundCause.SWITCHED_TO_PICKUP.amountOf(shop)).isEqualByComparingTo("30000");
        assertThat(RetailRefundCause.CARRIER_RETURNED.amountOf(paidOrder("GHTK", 45_000))).isEqualByComparingTo("900000");
        assertThat(RetailRefundCause.SWITCHED_TO_PICKUP.amountOf(paidOrder("PICKUP", 0))).isZero();
    }

    @Test
    void requestIsCreatedOncePerCauseWithTheVnpayTransactionNumber() {
        var order = paidOrder("SHOP_DELIVERY", 30_000);
        when(repo.existsByBranchOrder_IdAndCause(order.getId(), RetailRefundCause.DELIVERY_FAILED)).thenReturn(false, true);
        when(repo.save(any(RetailRefundRequest.class))).thenAnswer(call -> call.getArgument(0));

        var created = service.request(order, RetailRefundCause.DELIVERY_FAILED, NOW);
        var again = service.request(order, RetailRefundCause.DELIVERY_FAILED, NOW);

        assertThat(created).hasValueSatisfying(refund -> {
            assertThat(refund.getAmount()).isEqualByComparingTo("900000");
            assertThat(refund.getLocationId()).isEqualTo(BRANCH);
            assertThat(refund.getOriginalTransactionReference()).isEqualTo("14567890");
            assertThat(refund.getState()).isEqualTo(RetailRefundState.PENDING);
            assertThat(refund.getCreatedAt()).isEqualTo(NOW);
        });
        assertThat(again).isEmpty();
        verify(repo, times(1)).save(any());
    }

    @Test
    void requestOfZeroIsNeverCreated() {
        var pickup = paidOrder("PICKUP", 0);
        assertThat(service.request(pickup, RetailRefundCause.SWITCHED_TO_PICKUP, NOW)).isEmpty();
        verify(repo, never()).save(any());
        assertThatThrownBy(() -> new RetailRefundRequest(pickup, RetailRefundCause.SWITCHED_TO_PICKUP, NOW))
            .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void managerOfTheBranchRecordsTheCodeOnceAndARepeatChangesNothing() {
        var refund = new RetailRefundRequest(paidOrder("SHOP_DELIVERY", 30_000), RetailRefundCause.INSPECTION_FAILED, NOW);
        when(repo.lockById("r1")).thenReturn(Optional.of(refund));
        when(contacts.findContact(77L)).thenReturn(Optional.of(new StaffContactFacade.StaffContact(77L, "Trần Quản Lý", "0900")));

        var view = service.markRefunded(manager(BRANCH), "r1", new RetailRefundDtos.MarkRefundedRequest("  DEMO-0001 "));
        var repeat = service.markRefunded(manager(BRANCH), "r1", new RetailRefundDtos.MarkRefundedRequest("OTHER-9"));

        assertThat(view.state()).isEqualTo("REFUNDED");
        assertThat(view.refundTransactionCode()).isEqualTo("DEMO-0001");
        assertThat(view.refundedByName()).isEqualTo("Trần Quản Lý");
        assertThat(view.refundedAt()).isEqualTo(NOW);
        assertThat(view.amount()).isEqualTo("930000");
        assertThat(view.orderCode()).isNotBlank();
        assertThat(repeat.refundTransactionCode()).isEqualTo("DEMO-0001");
        assertThat(refund.getRefundedByAccountId()).isEqualTo(77L);
    }

    @Test
    void managerWithoutAContactIsNamedByAccount() {
        var refund = new RetailRefundRequest(paidOrder("GHTK", 45_000), RetailRefundCause.CARRIER_RETURNED, NOW);
        when(repo.lockById("r1")).thenReturn(Optional.of(refund));
        when(contacts.findContact(77L)).thenReturn(Optional.empty());
        assertThat(service.markRefunded(manager(BRANCH), "r1", new RetailRefundDtos.MarkRefundedRequest("FT1")).refundedByName())
            .isEqualTo("Quản lý #77");
    }

    @Test
    void codeMustBeOneToSixtyFourVisibleCharacters() {
        for (String bad : new String[] {null, "", "   ", "FT 123", "x".repeat(65), "mã-có-dấu"}) {
            assertThatThrownBy(() -> service.markRefunded(manager(BRANCH), "r1", new RetailRefundDtos.MarkRefundedRequest(bad)))
                .as(String.valueOf(bad))
                .isInstanceOfSatisfying(RetailConflictException.class,
                    ex -> assertThat(ex.code()).isEqualTo("RETAIL_REFUND_CODE_INVALID"));
        }
        assertThatThrownBy(() -> service.markRefunded(manager(BRANCH), "r1", null)).isInstanceOf(RetailConflictException.class);
        verifyNoInteractions(repo);
    }

    @Test
    void onlyAnActiveManagerOfTheBranchMayRecordOrList() {
        var refund = new RetailRefundRequest(paidOrder("SHOP_DELIVERY", 30_000), RetailRefundCause.DELIVERY_FAILED, NOW);
        when(repo.lockById("r1")).thenReturn(Optional.of(refund));
        var body = new RetailRefundDtos.MarkRefundedRequest("FT1");

        assertThatThrownBy(() -> service.markRefunded(manager(6L), "r1", body)).isInstanceOf(RetailAccessDeniedException.class);
        assertThatThrownBy(() -> service.markRefunded(actor(ActorRole.STAFF, ActorStatus.ACTIVE, BRANCH), "r1", body))
            .isInstanceOf(RetailAccessDeniedException.class);
        assertThatThrownBy(() -> service.markRefunded(actor(ActorRole.MANAGER, ActorStatus.SUSPENDED, BRANCH), "r1", body))
            .isInstanceOf(RetailAccessDeniedException.class);
        assertThatThrownBy(() -> service.markRefunded(null, "r1", body)).isInstanceOf(RetailUnauthorizedException.class);
        assertThatThrownBy(() -> service.list(actor(ActorRole.MEMBER, ActorStatus.ACTIVE), "PENDING", null, 0, 20))
            .isInstanceOf(RetailAccessDeniedException.class);
        assertThatThrownBy(() -> service.list(manager(BRANCH), "PENDING", 6L, 0, 20)).isInstanceOf(RetailAccessDeniedException.class);
        assertThat(refund.getState()).isEqualTo(RetailRefundState.PENDING);

        when(repo.lockById("missing")).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.markRefunded(manager(BRANCH), "missing", body)).isInstanceOf(RetailNotFoundException.class);
    }

    @Test
    @SuppressWarnings("unchecked")
    void listShowsPendingOldestFirstAndRefundedNewestFirstWithBothCounts() {
        var refund = new RetailRefundRequest(paidOrder("SHOP_DELIVERY", 30_000), RetailRefundCause.DELIVERY_FAILED, NOW);
        when(repo.findManagerRefunds(anyCollection(), any(), any())).thenAnswer(call -> new PageImpl<>(List.of(refund), call.getArgument(2), 1));
        when(repo.countByLocationIdInAndState(anyCollection(), eq(RetailRefundState.PENDING))).thenReturn(3L);
        when(repo.countByLocationIdInAndState(anyCollection(), eq(RetailRefundState.REFUNDED))).thenReturn(8L);

        var pending = service.list(manager(BRANCH, 6L), null, null, -1, 500);
        service.list(manager(BRANCH, 6L), "refunded", BRANCH, 0, 0);

        assertThat(pending.items()).singleElement().satisfies(item -> {
            assertThat(item.cause()).isEqualTo("DELIVERY_FAILED");
            assertThat(item.amount()).isEqualTo("900000");
        });
        assertThat(pending.page()).isZero();
        assertThat(pending.size()).isEqualTo(50);
        assertThat(pending.pendingCount()).isEqualTo(3L);
        assertThat(pending.refundedCount()).isEqualTo(8L);
        ArgumentCaptor<java.util.Collection<Long>> scope = ArgumentCaptor.forClass(java.util.Collection.class);
        ArgumentCaptor<RetailRefundState> state = ArgumentCaptor.forClass(RetailRefundState.class);
        ArgumentCaptor<Pageable> paging = ArgumentCaptor.forClass(Pageable.class);
        verify(repo, times(2)).findManagerRefunds(scope.capture(), state.capture(), paging.capture());
        assertThat(scope.getAllValues()).containsExactly(List.of(BRANCH, 6L), List.of(BRANCH));
        assertThat(state.getAllValues()).containsExactly(RetailRefundState.PENDING, RetailRefundState.REFUNDED);
        assertThat(paging.getAllValues().get(0).getSort()).isEqualTo(Sort.by("createdAt").descending());
        assertThat(paging.getAllValues().get(1).getSort()).isEqualTo(Sort.by("refundedAt").descending());
        assertThat(paging.getAllValues().get(1).getPageSize()).isEqualTo(20);
    }

    @Test
    void unknownStateIsRefusedAndAManagerWithoutBranchesSeesNothing() {
        assertThatThrownBy(() -> service.list(manager(BRANCH), "DONE", null, 0, 20))
            .isInstanceOfSatisfying(RetailConflictException.class,
                ex -> assertThat(ex.code()).isEqualTo("RETAIL_REFUND_STATE_INVALID"));
        var none = service.list(manager(), "PENDING", null, 0, 20);
        assertThat(none.items()).isEmpty();
        assertThat(none.pendingCount()).isZero();
        verifyNoInteractions(repo);
    }
}

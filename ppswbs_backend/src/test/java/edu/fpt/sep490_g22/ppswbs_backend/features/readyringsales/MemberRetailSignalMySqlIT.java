package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.dao.AccountRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.entity.Account;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.support.CatalogueTestSupport;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.GroupedCheckoutRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.RetailCartRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.GroupedCheckout;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.OrderItem;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailCart;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailOrder;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.facade.MemberRetailSignalFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.facade.MemberRetailSignalFacade.CartLineSignal;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.facade.MemberRetailSignalFacade.PurchasedLine;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.facade.MemberRetailSignalFacade.VariantSales;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * 015 T008 evidence on the MySQL 8.4 test database: the JPQL of {@link MemberRetailSignalFacade}. All rows are written
 * inside one transaction that is rolled back. Paid times are set in 2098 so that the global best-seller aggregate
 * only sees this test's orders.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.NONE)
@ActiveProfiles(CatalogueTestSupport.MYSQL_PROFILE)
class MemberRetailSignalMySqlIT {

    private static final Instant SINCE = Instant.parse("2098-06-01T00:00:00Z");
    private static final Instant BEFORE = Instant.parse("2098-05-01T00:00:00Z");
    private static final Instant JULY = Instant.parse("2098-07-01T00:00:00Z");
    private static final Instant MID_JULY = Instant.parse("2098-07-15T00:00:00Z");
    private static final Instant AUGUST = Instant.parse("2098-08-01T00:00:00Z");
    private static final Instant LONG_AGO = Instant.parse("2001-01-01T00:00:00Z");

    @Autowired private MemberRetailSignalFacade signals;
    @Autowired private AccountRepository accounts;
    @Autowired private GroupedCheckoutRepository checkouts;
    @Autowired private RetailCartRepository carts;
    @Autowired private EntityManager entityManager;
    @Autowired private TransactionTemplate transaction;

    private void rolledBack(Runnable work) {
        transaction.executeWithoutResult(status -> {
            try {
                work.run();
            } finally {
                status.setRollbackOnly();
            }
        });
    }

    @Test
    void paidLinesAndBestSellersCountOnlyPaidOrdersFromTheGivenTime() {
        rolledBack(() -> {
            long base = ThreadLocalRandom.current().nextLong(7_000_000_000L, 7_900_000_000L);
            long v1 = base + 1;
            long v2 = base + 2;
            long v3 = base + 3;
            long v4 = base + 4;
            long member = member("buyer");
            long other = member("other");

            order(member, JULY, new long[][] {{v1, 2}});
            order(member, AUGUST, new long[][] {{v2, 5}, {v1, 1}});
            order(member, BEFORE, new long[][] {{v3, 10}});
            order(member, null, new long[][] {{v4, 7}});
            order(other, MID_JULY, new long[][] {{v2, 1}});

            assertThat(signals.paidLinesSince(member, SINCE)).containsExactly(
                    new PurchasedLine(v1, JULY), new PurchasedLine(v1, AUGUST), new PurchasedLine(v2, AUGUST));
            assertThat(signals.paidLinesSince(member, AUGUST)).as("the lower bound is inclusive")
                    .containsExactly(new PurchasedLine(v1, AUGUST), new PurchasedLine(v2, AUGUST));
            assertThat(signals.paidLinesSince(other, SINCE)).containsExactly(new PurchasedLine(v2, MID_JULY));
            assertThat(signals.paidLinesSince(member("nobody"), SINCE)).isEmpty();

            assertThat(signals.bestSellingVariants(SINCE, 10))
                    .containsExactly(new VariantSales(v2, 6), new VariantSales(v1, 3));
            assertThat(signals.bestSellingVariants(SINCE, 1)).containsExactly(new VariantSales(v2, 6));
            assertThat(signals.bestSellingVariants(BEFORE, 10)).as("an older bound includes the earlier order")
                    .containsExactly(new VariantSales(v3, 10), new VariantSales(v2, 6), new VariantSales(v1, 3));
        });
    }

    /** Review 2026-12-14: an order cancelled after payment (GHTK return, missed pickup, Staff cancel) stays PAID but is no purchase. */
    @Test
    void ordersCancelledAfterPaymentAreNeitherPurchasesNorBestSellers() {
        rolledBack(() -> {
            long base = ThreadLocalRandom.current().nextLong(7_000_000_000L, 7_900_000_000L);
            long kept = base + 1;
            long refunded = base + 2;
            long member = member("cancelled");

            order(member, JULY, new long[][] {{kept, 1}});
            String cancelled = order(member, MID_JULY, new long[][] {{refunded, 9}});
            entityManager.createQuery("update RetailOrder o set o.cancelledAt = :at where o.id = :id")
                    .setParameter("at", AUGUST).setParameter("id", cancelled).executeUpdate();

            assertThat(signals.paidLinesSince(member, SINCE)).containsExactly(new PurchasedLine(kept, JULY));
            assertThat(signals.bestSellingVariants(SINCE, 10)).extracting(VariantSales::variantId)
                    .contains(kept).doesNotContain(refunded);
        });
    }

    /** 015 T041 (thinh 2026-12-14): every purchase excludes, with no time bound; unpaid and cancelled orders do not. */
    @Test
    void purchasedVariantIdsCoverEveryPaidOrderWithNoTimeBoundOnce() {
        rolledBack(() -> {
            long base = ThreadLocalRandom.current().nextLong(7_000_000_000L, 7_900_000_000L);
            long recent = base + 1;
            long old = base + 2;
            long unpaid = base + 3;
            long refunded = base + 4;
            long othersOnly = base + 5;
            long member = member("ever");
            long other = member("ever-other");

            order(member, AUGUST, new long[][] {{recent, 1}});
            order(member, JULY, new long[][] {{recent, 2}});
            order(member, LONG_AGO, new long[][] {{old, 1}});
            order(member, null, new long[][] {{unpaid, 1}});
            String cancelled = order(member, MID_JULY, new long[][] {{refunded, 1}});
            entityManager.createQuery("update RetailOrder o set o.cancelledAt = :at where o.id = :id")
                    .setParameter("at", AUGUST).setParameter("id", cancelled).executeUpdate();
            order(other, JULY, new long[][] {{othersOnly, 1}});

            assertThat(signals.purchasedVariantIds(member)).as("distinct, ascending, no time bound")
                    .containsExactly(recent, old);
            assertThat(signals.paidLinesSince(member, SINCE)).extracting(PurchasedLine::variantId)
                    .as("the 90-day style read still has its bound").doesNotContain(old);
            assertThat(signals.purchasedVariantIds(other)).containsExactly(othersOnly);
            assertThat(signals.purchasedVariantIds(member("ever-nobody"))).isEmpty();
        });
    }

    @Test
    void cartLinesAreTheMembersOwnCurrentLines() {
        rolledBack(() -> {
            long base = ThreadLocalRandom.current().nextLong(7_000_000_000L, 7_900_000_000L);
            long member = member("cart");
            long other = member("cart-other");
            RetailCart cart = new RetailCart(member);
            cart.addLine(base + 2, 1L, 1);
            cart.addLine(base + 1, 1L, 2);
            carts.saveAndFlush(cart);
            RetailCart otherCart = new RetailCart(other);
            otherCart.addLine(base + 9, 1L, 1);
            carts.saveAndFlush(otherCart);

            assertThat(signals.currentCartLines(member))
                    .extracting(CartLineSignal::variantId).containsExactlyInAnyOrder(base + 1, base + 2);
            assertThat(signals.currentCartLines(member)).allSatisfy(line -> assertThat(line.addedAt()).isNotNull())
                    .isSortedAccordingTo(java.util.Comparator.comparing(CartLineSignal::addedAt)
                            .thenComparingLong(CartLineSignal::variantId));
            assertThat(signals.currentCartLines(other)).extracting(CartLineSignal::variantId).containsExactly(base + 9);
            assertThat(signals.currentCartLines(member("no-cart"))).isEmpty();
        });
    }

    private long member(String tag) {
        String random = UUID.randomUUID().toString();
        return accounts.saveAndFlush(Account.builder().firebaseUid("pz-signal-" + tag + "-" + random)
                .loginEmail("pz-signal-" + tag + "-" + random + "@example.test").build()).getId();
    }

    /** One grouped checkout with one branch order; {@code paidAt == null} leaves it unpaid. Lines are {variant, qty}. */
    private String order(long member, Instant paidAt, long[][] lines) {
        BigDecimal subtotal = new BigDecimal("100000");
        GroupedCheckout checkout = new GroupedCheckout(member, "pz-signal-" + UUID.randomUUID(), 1L, subtotal,
                BigDecimal.ZERO, BigDecimal.ZERO);
        RetailOrder order = new RetailOrder(checkout, 1L, "PICKUP", subtotal, BigDecimal.ZERO, BigDecimal.ZERO);
        checkout.addOrder(order);
        for (long[] line : lines) {
            order.addItem(new OrderItem(order, line[0], (int) line[1], new BigDecimal("10000")));
        }
        if (paidAt != null) {
            checkout.markPaid();
        }
        checkouts.saveAndFlush(checkout);
        if (paidAt != null) {
            entityManager.createQuery("update RetailOrder o set o.paidAt = :at where o.id = :id")
                    .setParameter("at", paidAt)
                    .setParameter("id", order.getId())
                    .executeUpdate();
        }
        return order.getId();
    }
}

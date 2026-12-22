package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.RetailCartRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto.CartDtos;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.CartLine;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailCart;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.facade.RetailCataloguePort;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Instant;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** Thinh, 2026-12-22: the cart shows the newest line first, so the branch of the newest line comes first too. */
class CartServiceOrderTest {
    private final RetailCartRepository carts = mock(RetailCartRepository.class);
    private final RetailCataloguePort catalogue = mock(RetailCataloguePort.class);
    private final CartService service = new CartService(carts, catalogue);

    @Test
    void theNewestLineComesFirstAndALineNotYetSavedIsTheNewest() {
        RetailCart cart = new RetailCart(99L);
        cart.addLine(10L, 1L, 1); // Tây Hồ, oldest
        cart.addLine(20L, 2L, 1); // Hoàn Kiếm, newest saved
        cart.addLine(30L, 1L, 2); // Tây Hồ, in between
        cart.addLine(40L, 3L, 1); // just added in this request: no creation time yet
        created(cart, 0, "2026-12-20T01:00:00Z");
        created(cart, 1, "2026-12-22T01:00:00Z");
        created(cart, 2, "2026-12-21T01:00:00Z");
        when(carts.findByMemberAccountId(99L)).thenReturn(Optional.of(cart));
        when(catalogue.readCartProduct(any(), any()))
            .thenReturn(new RetailCataloguePort.CartProductFact("Nhẫn", "SP-1", 9, "550000", "VND", "2", true));

        CartDtos.RetailCartView view = service.getCart(99L);

        assertThat(view.lines()).extracting(CartDtos.CartLineView::variantId).containsExactly(40L, 20L, 30L, 10L);
        assertThat(view.lines()).extracting(CartDtos.CartLineView::locationId).containsExactly(3L, 2L, 1L, 1L);
    }

    private static void created(RetailCart cart, int index, String at) {
        CartLine line = cart.getLines().get(index);
        ReflectionTestUtils.setField(line, "createdAt", Instant.parse(at));
    }
}

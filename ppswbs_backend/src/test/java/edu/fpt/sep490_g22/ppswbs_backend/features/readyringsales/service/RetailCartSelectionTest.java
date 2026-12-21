package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailCart;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class RetailCartSelectionTest {

    @Test
    void nullSelectionKeepsWholeCart() {
        var cart = cart();
        assertThat(RetailCartSelection.select(cart, null)).hasSize(3);
    }

    @Test
    void selectsOnlyTickedLinesInCartOrder() {
        var cart = cart();
        var selected = RetailCartSelection.select(cart, List.of("line-3", "line-1"));
        assertThat(selected).extracting("id").containsExactly("line-1", "line-3");
    }

    @Test
    void rejectsEmptyDuplicateAndUnknownSelections() {
        var cart = cart();
        assertThatThrownBy(() -> RetailCartSelection.select(cart, List.of())).isInstanceOf(RetailConflictException.class);
        assertThatThrownBy(() -> RetailCartSelection.select(cart, List.of("line-1", "line-1"))).isInstanceOf(RetailConflictException.class);
        assertThatThrownBy(() -> RetailCartSelection.select(cart, List.of("line-9"))).isInstanceOf(RetailConflictException.class);
    }

    @Test
    void removesOnlyCheckedOutLines() {
        var cart = cart();
        var selected = RetailCartSelection.select(cart, List.of("line-2"));
        RetailCartSelection.removeCheckedOut(cart, selected);
        assertThat(cart.getLines()).extracting("id").containsExactly("line-1", "line-3");
    }

    @Test
    void buyNowChecksOutTheChosenQuantityNotTheCartQuantity() {
        var cart = cart();
        cart.getLines().get(1).changeQuantity(3);
        var selected = RetailCartSelection.select(cart, List.of("line-2"), 1);
        assertThat(selected).singleElement().satisfies(line -> {
            assertThat(line.getId()).isEqualTo("line-2");
            assertThat(line.getQuantity()).isEqualTo(1);
        });
        // The cart itself is untouched until the order is placed.
        assertThat(cart.getLines().get(1).getQuantity()).isEqualTo(3);
    }

    @Test
    void buyNowMayAskForMoreThanTheCartHolds() {
        var cart = cart();
        assertThat(RetailCartSelection.select(cart, List.of("line-1"), 4)).singleElement()
            .satisfies(line -> assertThat(line.getQuantity()).isEqualTo(4));
    }

    @Test
    void buyNowNeedsExactlyOneLineAndAQuantityFrom1To99() {
        var cart = cart();
        assertThatThrownBy(() -> RetailCartSelection.select(cart, null, 1)).isInstanceOf(RetailConflictException.class);
        assertThatThrownBy(() -> RetailCartSelection.select(cart, List.of("line-1", "line-2"), 1)).isInstanceOf(RetailConflictException.class);
        assertThatThrownBy(() -> RetailCartSelection.select(cart, List.of("line-1"), 0)).isInstanceOf(RetailConflictException.class);
        assertThatThrownBy(() -> RetailCartSelection.select(cart, List.of("line-1"), 100)).isInstanceOf(RetailConflictException.class);
        assertThat(RetailCartSelection.select(cart, List.of("line-1"), null)).hasSize(1);
    }

    @Test
    void afterABuyNowTheRestOfTheLineStaysInTheCart() {
        var cart = cart();
        cart.getLines().get(1).changeQuantity(3);
        RetailCartSelection.removeCheckedOut(cart, RetailCartSelection.select(cart, List.of("line-2"), 1));
        assertThat(cart.getLines()).extracting("id").containsExactly("line-1", "line-2", "line-3");
        assertThat(cart.getLines().get(1).getQuantity()).isEqualTo(2);
    }

    @Test
    void aBuyNowOfAtLeastTheCartQuantityRemovesTheLine() {
        var cart = cart();
        RetailCartSelection.removeCheckedOut(cart, RetailCartSelection.select(cart, List.of("line-1"), 3));
        assertThat(cart.getLines()).extracting("id").containsExactly("line-2", "line-3");
    }

    @Test
    void anAcceptedQuoteTakesItsQuantitiesOffTheMatchingLines() {
        var cart = cart();
        RetailCartSelection.removeBought(cart, java.util.Map.of(
            new edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.BranchVariant(102L, 10L), 1,
            new edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.BranchVariant(201L, 20L), 1));
        assertThat(cart.getLines()).extracting("id").containsExactly("line-1", "line-2");
        assertThat(cart.getLines().get(1).getQuantity()).isEqualTo(1);
    }

    private RetailCart cart() {
        var cart = new RetailCart(1L);
        cart.addLine(101L, 10L, 1);
        cart.addLine(102L, 10L, 2);
        cart.addLine(201L, 20L, 1);
        for (int index = 0; index < cart.getLines().size(); index++) {
            ReflectionTestUtils.setField(cart.getLines().get(index), "id", "line-" + (index + 1));
        }
        return cart;
    }
}

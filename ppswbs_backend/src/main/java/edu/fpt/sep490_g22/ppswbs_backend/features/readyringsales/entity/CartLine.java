package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "retail_cart_lines")
@Getter
@NoArgsConstructor
public class CartLine {

    @Id
    @Column(length = 36)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "cart_id", nullable = false)
    private RetailCart cart;

    @Column(name = "variant_id", nullable = false)
    private Long variantId;

    @Column(name = "location_id", nullable = false)
    private Long locationId;

    @Column(nullable = false)
    private int quantity;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    CartLine(RetailCart cart, Long variantId, Long locationId, int quantity) {
        this.cart = cart;
        this.variantId = variantId;
        this.locationId = locationId;
        this.quantity = quantity;
    }

    @PrePersist
    void assignId() {
        if (id == null) {
            id = UUID.randomUUID().toString();
        }
    }

    public void changeQuantity(int quantity) {
        this.quantity = quantity;
    }

    /**
     * "Mua ngay" (Session 2026-12-21): the same cart line checked out with the quantity the Member chose on the
     * product page instead of the quantity in the cart. The copy is never persisted; the cart keeps its own line.
     */
    public CartLine forBuyNow(int buyNowQuantity) {
        CartLine copy = new CartLine(cart, variantId, locationId, buyNowQuantity);
        copy.id = id;
        return copy;
    }
}

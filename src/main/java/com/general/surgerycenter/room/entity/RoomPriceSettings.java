package com.general.surgerycenter.room.entity;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Getter
@Setter
@Entity
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Table(name = "room_price_settings")
public class RoomPriceSettings {

    @Id
    @Setter(AccessLevel.NONE)
    @Column(name = "id")
    @Builder.Default
    private Integer id = 1;

    @Column(name = "operation_price", nullable = false)
    private BigDecimal operationPrice;

    @Column(name = "internal_standard_price", nullable = false)
    private BigDecimal internalStandardPrice;

    @Column(name = "internal_vip_price", nullable = false)
    private BigDecimal internalVipPrice;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @PrePersist
    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }
}
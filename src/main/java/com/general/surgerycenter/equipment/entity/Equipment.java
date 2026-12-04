package com.general.surgerycenter.equipment.entity;

import jakarta.persistence.*;
import jakarta.validation.constraints.PositiveOrZero;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;

@Entity
@Table(name = "equipment")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Equipment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "equipment_id")
    private Integer equipmentId;

    @Column(name = "equipment_name", nullable = false, unique = true)
    private String equipmentName;

    @Column(name = "equipment_type")
    private String equipmentType;

    @Column(name = "purchase_date")
    private LocalDate purchaseDate;

    @Column(name = "serial_number", unique = true)
    private String serialNumber;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false)
    private EquipmentStatus status;

    @Column(name = "warranty_expiry")
    private LocalDate warrantyExpiry;

    @PositiveOrZero(message = "سعر الدقيقة يجب أن يكون صفراً أو أكثر")
    @Column(name = "price_per_minute")
    private BigDecimal pricePerMinute;
}
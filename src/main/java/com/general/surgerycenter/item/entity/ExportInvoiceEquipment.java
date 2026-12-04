package com.general.surgerycenter.item.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.general.surgerycenter.equipment.entity.Equipment;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;

@Entity
@Table(name = "export_invoice_equipment")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ExportInvoiceEquipment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "usage_id")
    private Integer usageId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "invoice_id", nullable = false)
    @JsonIgnore
    private ExportInvoice exportInvoice;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "equipment_id", nullable = false)
    private Equipment equipment;

    // ✅ snapshot لسعر الدقيقة وقت الاستخدام
    @Column(name = "fee_snapshot", nullable = false)
    private BigDecimal feeSnapshot;

    // ✅ جديد: عدد الدقائق المستخدمة
    @Column(name = "minutes_used", nullable = false)
    @Builder.Default
    private Integer minutesUsed = 1;

    // ✅ جديد: التكلفة الفعلية = feeSnapshot × minutesUsed
    @Column(name = "total_fee", nullable = false)
    @Builder.Default
    private BigDecimal totalFee = BigDecimal.ZERO;
}
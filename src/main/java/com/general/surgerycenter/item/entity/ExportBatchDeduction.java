package com.general.surgerycenter.item.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;

@Entity
@Table(name = "export_batch_deduction")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ExportBatchDeduction {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "deduction_id")
    private Integer deductionId;

    @Column(name = "quantity_deducted", nullable = false)
    private BigDecimal quantityDeducted;

    @Column(name = "unit_cost_snapshot", nullable = false)
    private BigDecimal unitCostSnapshot;

    @Column(name = "capital_used", nullable = false)
    private BigDecimal capitalUsed;

    @Column(name = "profit", nullable = false)
    private BigDecimal profit;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false)
    @Builder.Default
    private DeductionStatus status = DeductionStatus.ACTIVE;

    // ✨ REMOVED: @BatchSize(size = 25) — غير مسموح على @ManyToOne
    //             بدلاً منه: @BatchSize على ItemBatch class level (تم في الملف 2)
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "batch_id", nullable = false)
    @JsonIgnore
    private ItemBatch batch;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "invoice_item_id", nullable = false)
    @JsonIgnore
    private ExportInvoiceItem invoiceItem;
}
package com.general.surgerycenter.item.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.general.surgerycenter.user.entity.UserAccount;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.BatchSize;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(
        name = "item_batch",
        uniqueConstraints = @UniqueConstraint(
                name = "uk_batch_number",
                columnNames = "batch_number"
        )
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
// ✨ FIX: @BatchSize على الـ entity class (مسموح) — يفعّل batch fetch
//         عند تحميل ItemBatch كـ proxy من أي @ManyToOne (مثل ExportBatchDeduction.batch)
@BatchSize(size = 25)
public class ItemBatch {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "batch_id")
    private Integer batchId;

    @Column(name = "batch_number", nullable = false, unique = true)
    private String batchNumber;

    @Column(name = "expiry_date", nullable = false)
    private LocalDate expiryDate;

    @Column(name = "received_date", nullable = false)
    private LocalDate receivedDate;

    @Column(name = "purchase_price", nullable = false)
    private BigDecimal purchasePrice;

    @Column(name = "min_sale_price", nullable = false)
    private BigDecimal minSalePrice;

    @Column(name = "quantity", nullable = false)
    private BigDecimal quantity;

    @Column(name = "quantity_received", nullable = false)
    private BigDecimal quantityReceived;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false)
    @Builder.Default
    private BatchStatus status = BatchStatus.ACTIVE;

    @Column(name = "supplier")
    private String supplier;

    // ✨ REMOVED: @BatchSize(size = 25) — غير مسموح على @ManyToOne
    //             بدلاً منه: @BatchSize على Item class level
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "item_id", nullable = false)
    @JsonIgnore
    private Item item;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "created_by")
    @JsonIgnore
    private UserAccount createdBy;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @Version
    @Column(name = "version", nullable = false)
    @Builder.Default
    private Long version = 0L;

    @PrePersist
    protected void onCreate() {
        this.createdAt = LocalDateTime.now();
        if (this.version == null) this.version = 0L;
        if (this.status == null) this.status = BatchStatus.ACTIVE;
    }
}
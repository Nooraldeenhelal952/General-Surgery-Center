package com.general.surgerycenter.inventory.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.general.surgerycenter.item.entity.ItemBatch;
import com.general.surgerycenter.user.entity.UserAccount;
import jakarta.persistence.*;
import jakarta.validation.constraints.PositiveOrZero;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(
        name = "inventory",
        indexes = {
                @Index(name = "idx_inventory_batch", columnList = "batch_id"),
                @Index(name = "idx_inventory_date", columnList = "transaction_date"),
                @Index(name = "idx_inventory_type", columnList = "transaction_type"),
                @Index(name = "idx_inventory_reference", columnList = "reference_type, reference_id")
        }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Inventory {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "transaction_id")
    private Integer transactionId;

    @PositiveOrZero(message = "الكمية يجب أن تكون صفراً أو أكبر من الصفر | Quantity must be zero or positive")
    @Column(name = "quantity", nullable = false)
    private BigDecimal quantity;

    // ✅ Snapshot لتكلفة الوحدة وقت الحركة
    @Column(name = "unit_cost_snapshot")
    private BigDecimal unitCostSnapshot;

    @Column(name = "transaction_date", nullable = false)
    private LocalDate transactionDate;

    @Enumerated(EnumType.STRING)
    @Column(name = "transaction_type", nullable = false)
    private TransactionType transactionType;

    // ✅ المرجع اللي أنشأ الحركة
    @Enumerated(EnumType.STRING)
    @Column(name = "reference_type")
    private InventoryReferenceType referenceType;

    // ✅ ID المرجع (invoiceId, purchaseId, إلخ)
    @Column(name = "reference_id")
    private Integer referenceId;

    // ✅ ملاحظات اختيارية
    @Column(name = "notes", length = 500)
    private String notes;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "batch_id", nullable = false)
    @JsonIgnore
    private ItemBatch batch;

    // ✅ مين عمل الحركة
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "created_by")
    @JsonIgnore
    private UserAccount createdBy;

    // ✅ وقت الإنشاء
    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        this.createdAt = LocalDateTime.now();
        if (this.transactionDate == null) {
            this.transactionDate = LocalDate.now();
        }
    }
}
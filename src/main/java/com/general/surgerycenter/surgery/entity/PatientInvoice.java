package com.general.surgerycenter.surgery.entity;

import com.general.surgerycenter.patients.entity.Patient;
import jakarta.persistence.*;
import jakarta.validation.constraints.PositiveOrZero;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Entity
@Table(name = "patient_invoice")
public class PatientInvoice {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Setter(AccessLevel.NONE)
    @Column(name = "Invoice_ID")
    private Integer invoiceId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "Surgery_ID", nullable = false)
    private Surgery surgery;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "Patient_ID", nullable = false)
    private Patient patient;

    @PositiveOrZero(message = "رسوم غرفة العمليات لا يمكن أن تكون سالبة")
    @Column(name = "Operation_Room_Fee", nullable = false)
    private BigDecimal operationRoomFee;

    @PositiveOrZero(message = "رسوم غرفة الإفاقة لا يمكن أن تكون سالبة")
    @Column(name = "Recovery_Room_Fee", nullable = false)
    private BigDecimal recoveryRoomFee;

    @PositiveOrZero(message = "الإجمالي لا يمكن أن يكون سالباً")
    @Column(name = "Total_Amount", nullable = false)
    private BigDecimal totalAmount;

    @Deprecated
    @Builder.Default
    @Column(name = "Paid_Amount", nullable = false)
    private BigDecimal paidAmount = BigDecimal.ZERO;

    @Deprecated
    @Column(name = "Remaining_Amount", nullable = false)
    private BigDecimal remainingAmount;

    @Deprecated
    @Builder.Default
    @Enumerated(EnumType.STRING)
    @Column(name = "Status", nullable = false)
    private PatientInvoiceStatus status = PatientInvoiceStatus.Paid;

    @Builder.Default
    @Column(name = "Deleted", nullable = false)
    private Boolean deleted = false;

    // ✨ إصلاح A: يميّز بين "ملغاة يدويًا" و "ملغاة بسبب حذف العملية"
    @Builder.Default
    @Column(name = "deleted_by_surgery", nullable = false)
    private Boolean deletedBySurgery = false;

    @Column(name = "Created_At", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "Updated_At")
    private LocalDateTime updatedAt;

    // ✨ إصلاح D: Optimistic locking
    @Version
    @Column(name = "version", nullable = false)
    @Builder.Default
    private Long version = 0L;

    @PrePersist
    protected void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        createdAt = now;
        updatedAt = now;
        if (paidAmount == null)          paidAmount = totalAmount;
        if (remainingAmount == null)     remainingAmount = BigDecimal.ZERO;
        if (status == null)              status = PatientInvoiceStatus.Paid;
        if (deleted == null)             deleted = false;
        if (deletedBySurgery == null)    deletedBySurgery = false;
        if (version == null)             version = 0L;
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }
}
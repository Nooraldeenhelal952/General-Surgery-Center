package com.general.surgerycenter.loans.entity;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;

@Entity
@Table(name = "loan_repayment")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class LoanRepayment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "repayment_id")
    private Integer repaymentId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "loan_id", nullable = false)
    private StaffLoan loan;

    @Column(name = "repayment_amount", nullable = false, precision = 38, scale = 2)
    private BigDecimal repaymentAmount;

    @Column(name = "repayment_date", nullable = false)
    private LocalDate repaymentDate;
    @Enumerated(EnumType.STRING)
    @Column(name = "payment_method", nullable = false, length = 20)
    @Builder.Default
    private PaymentMethod paymentMethod = PaymentMethod.Cash;

    @Column(name = "notes", length = 255)
    private String notes;
    @PrePersist
    protected void onPersist() {
        if (paymentMethod == null) paymentMethod = PaymentMethod.Cash;
    }
}
package com.general.surgerycenter.loans.entity;

import com.general.surgerycenter.staff.entity.Staff;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "staff_loan")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class StaffLoan {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "loan_id")
    private Integer loanId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "staff_id", nullable = false)
    private Staff staff;

    @Column(name = "loan_amount", nullable = false, precision = 38, scale = 2)
    private BigDecimal loanAmount;

    @Column(name = "remaining_amount", nullable = false, precision = 38, scale = 2)
    private BigDecimal remainingAmount;

    @Column(name = "loan_date", nullable = false)
    private LocalDateTime loanDate;

    @Enumerated(EnumType.STRING)
    @Column(name = "status")
    private LoanStatus status;

    @Column(name = "notes", length = 255)
    private String notes;

    // ✅ @Version للـ Optimistic Locking — يمنع race condition في السدادات المتزامنة
    // لو اتنين حاولوا يعدلوا في نفس الوقت، التاني بيرمي OptimisticLockException
    @Version
    @Column(name = "version", nullable = false)
    @Builder.Default
    private Long version = 0L;

    @OneToMany(mappedBy = "loan", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    @Builder.Default
    private List<LoanRepayment> repayments = new ArrayList<>();

    @PrePersist
    protected void onCreate() {
        if (loanDate == null) loanDate = LocalDateTime.now();
        if (remainingAmount == null) remainingAmount = loanAmount;
        if (status == null) status = LoanStatus.Active;
    }
}
package com.general.surgerycenter.loans.repository;

import com.general.surgerycenter.loans.entity.LoanRepayment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

@Repository
public interface LoanRepaymentRepository
        extends JpaRepository<LoanRepayment, Integer> {

    List<LoanRepayment> findByLoan_LoanIdOrderByRepaymentDateDesc(Integer loanId);

    @Query("SELECT COALESCE(SUM(r.repaymentAmount), 0) FROM LoanRepayment r " +
            "WHERE r.repaymentDate BETWEEN :from AND :to")
    BigDecimal sumBetween(@Param("from") LocalDate from,
                          @Param("to") LocalDate to);

    @Query("SELECT COALESCE(SUM(r.repaymentAmount), 0) FROM LoanRepayment r " +
            "WHERE r.loan.staff.staffId = :staffId")
    BigDecimal sumByStaff(@Param("staffId") Integer staffId);

    // ═══════════════════════════════════════════════════════════
    //  [Expenses] تفصيل شهري للسدادات
    // ═══════════════════════════════════════════════════════════

    @Query("""
        SELECT YEAR(r.repaymentDate), MONTH(r.repaymentDate),
               COALESCE(SUM(r.repaymentAmount), 0)
        FROM LoanRepayment r
        WHERE r.repaymentDate BETWEEN :from AND :to
        GROUP BY YEAR(r.repaymentDate), MONTH(r.repaymentDate)
        ORDER BY YEAR(r.repaymentDate), MONTH(r.repaymentDate)
    """)
    List<Object[]> sumByMonth(@Param("from") LocalDate from,
                              @Param("to") LocalDate to);
}
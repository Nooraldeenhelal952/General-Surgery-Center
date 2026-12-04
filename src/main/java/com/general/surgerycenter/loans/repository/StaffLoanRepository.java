package com.general.surgerycenter.loans.repository;

import com.general.surgerycenter.loans.entity.LoanStatus;
import com.general.surgerycenter.loans.entity.StaffLoan;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@Repository
public interface StaffLoanRepository
        extends JpaRepository<StaffLoan, Integer>,
        JpaSpecificationExecutor<StaffLoan> {

    // ✅ pessimistic lock للسداد — يمنع race condition
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT l FROM StaffLoan l WHERE l.loanId = :id")
    Optional<StaffLoan> findByIdForUpdate(@Param("id") Integer id);

    // ✅ تحميل staff مع loan (تجنب N+1 في mapToDTO)
    @Override
    @EntityGraph(attributePaths = {"staff"})
    Optional<StaffLoan> findById(Integer id);

    @EntityGraph(attributePaths = {"staff"})
    List<StaffLoan> findByStaff_StaffIdOrderByLoanDateDesc(Integer staffId);

    @EntityGraph(attributePaths = {"staff"})
    List<StaffLoan> findByStatusOrderByLoanDateDesc(LoanStatus status);

    @Query("SELECT COALESCE(SUM(l.loanAmount), 0) FROM StaffLoan l")
    BigDecimal sumAllLoans();

    @Query("SELECT COALESCE(SUM(l.remainingAmount), 0) FROM StaffLoan l")
    BigDecimal sumAllRemaining();

    @Query("SELECT COALESCE(SUM(l.loanAmount), 0) FROM StaffLoan l " +
            "WHERE l.staff.staffId = :staffId")
    BigDecimal sumByStaff(@Param("staffId") Integer staffId);

    @Query("SELECT COALESCE(SUM(l.remainingAmount), 0) FROM StaffLoan l " +
            "WHERE l.staff.staffId = :staffId")
    BigDecimal sumRemainingByStaff(@Param("staffId") Integer staffId);

    @Query("SELECT COALESCE(SUM(l.loanAmount), 0) FROM StaffLoan l " +
            "WHERE CAST(l.loanDate AS date) BETWEEN :from AND :to")
    BigDecimal sumBetween(@Param("from") LocalDate from,
                          @Param("to") LocalDate to);

    @Query("SELECT COUNT(l) FROM StaffLoan l WHERE l.status = :status")
    long countByStatus(@Param("status") LoanStatus status);

    @Query("""
        SELECT COUNT(l)
        FROM StaffLoan l
        WHERE CAST(l.loanDate AS date) BETWEEN :from AND :to
    """)
    long countBetween(@Param("from") LocalDate from,
                      @Param("to") LocalDate to);

    @Query("""
        SELECT YEAR(l.loanDate), MONTH(l.loanDate),
               COALESCE(SUM(l.loanAmount), 0), COUNT(l)
        FROM StaffLoan l
        WHERE CAST(l.loanDate AS date) BETWEEN :from AND :to
        GROUP BY YEAR(l.loanDate), MONTH(l.loanDate)
        ORDER BY YEAR(l.loanDate), MONTH(l.loanDate)
    """)
    List<Object[]> sumLoansByMonth(@Param("from") LocalDate from,
                                   @Param("to") LocalDate to);
}
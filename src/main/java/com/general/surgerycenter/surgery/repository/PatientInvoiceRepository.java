package com.general.surgerycenter.surgery.repository;

import com.general.surgerycenter.surgery.entity.PatientInvoice;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@Repository
public interface PatientInvoiceRepository extends JpaRepository<PatientInvoice, Integer> {

    // ✅ الفاتورة النشطة الوحيدة للعملية
    @EntityGraph(attributePaths = {"surgery", "patient"})
    Optional<PatientInvoice> findFirstBySurgerySurgeryIdAndDeletedFalseOrderByInvoiceIdDesc(Integer surgeryId);

    // ✅ كل الفواتير للعملية (بما فيها الملغاة)
    @EntityGraph(attributePaths = {"surgery", "patient"})
    List<PatientInvoice> findAllBySurgerySurgeryId(Integer surgeryId);

    // ✅ هل فيه فاتورة نشطة للعملية؟
    boolean existsBySurgerySurgeryIdAndDeletedFalse(Integer surgeryId);

    // ✅ للـ hard delete: كل الفواتير الملغاة
    List<PatientInvoice> findAllBySurgerySurgeryIdAndDeletedTrue(Integer surgeryId);

    // ═══════════════════════════════════════════════════════════
    //  ✨ جديد — Bulk delete by surgeryId (يتفادى TransientObjectException)
    //     clearAutomatically + flushAutomatically لتفريغ الـ persistence context
    // ═══════════════════════════════════════════════════════════
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("DELETE FROM PatientInvoice pi WHERE pi.surgery.surgeryId = :surgeryId")
    void deleteAllBySurgeryIdBulk(@Param("surgeryId") Integer surgeryId);

    // ✅ كل فواتير المرضى في فترة
    @EntityGraph(attributePaths = {
            "surgery",
            "surgery.patient",
            "surgery.doctor",
            "surgery.surgeryType",
            "surgery.operationRoom",
            "surgery.recoveryRoom",
            "patient"
    })
    @Query("SELECT pi FROM PatientInvoice pi " +
            "WHERE pi.surgery.surgeryDate BETWEEN :from AND :to " +
            "AND pi.deleted = false " +
            "ORDER BY pi.surgery.surgeryDate DESC, pi.invoiceId DESC")
    List<PatientInvoice> findBySurgeryDateBetween(
            @Param("from") LocalDate from,
            @Param("to") LocalDate to);

    // ═══════════════════════════════════════════════════════════
    //  Aggregates
    // ═══════════════════════════════════════════════════════════

    @Query("""
        SELECT COALESCE(SUM(p.totalAmount), 0) FROM PatientInvoice p
        WHERE p.surgery.surgeryDate BETWEEN :from AND :to
        AND p.deleted = false
    """)
    BigDecimal sumReceptionTotal(@Param("from") LocalDate from, @Param("to") LocalDate to);

    @Query("""
        SELECT COUNT(p) FROM PatientInvoice p
        WHERE p.surgery.surgeryDate BETWEEN :from AND :to
        AND p.deleted = false
    """)
    long countReceptionInvoices(@Param("from") LocalDate from, @Param("to") LocalDate to);

    @Query(value = """
        SELECT DATE_FORMAT(s.surgery_date, '%Y-%m') AS ym,
               COALESCE(SUM(p.total_amount), 0)
        FROM patient_invoice p
        JOIN surgeries s ON p.Surgery_ID = s.Surgery_ID
        WHERE s.surgery_date BETWEEN :from AND :to
          AND p.Deleted = 0
        GROUP BY DATE_FORMAT(s.surgery_date, '%Y-%m')
        ORDER BY ym
    """, nativeQuery = true)
    List<Object[]> sumReceptionByMonth(@Param("from") LocalDate from, @Param("to") LocalDate to);

    // ═══════════════════════════════════════════════════════════
    //  Pagination
    // ═══════════════════════════════════════════════════════════
    @EntityGraph(attributePaths = {
            "surgery", "surgery.patient", "surgery.doctor",
            "surgery.surgeryType", "surgery.operationRoom"
    })
    @Query("""
        SELECT p FROM PatientInvoice p
        WHERE p.surgery.surgeryDate BETWEEN :from AND :to
        AND p.deleted = false
        ORDER BY p.surgery.surgeryDate DESC, p.invoiceId DESC
    """)
    Page<PatientInvoice> findBySurgeryDateBetweenPaged(
            @Param("from") LocalDate from, @Param("to") LocalDate to, Pageable pageable);
}
package com.general.surgerycenter.item.repository;

import com.general.surgerycenter.item.entity.ExportInvoice;
import com.general.surgerycenter.item.entity.InvoiceType;
import com.general.surgerycenter.item.response_dto.ExportInvoiceSummaryDTO;
import com.general.surgerycenter.surgery.entity.Surgery;
import com.general.surgerycenter.surgery.entity.SurgeryStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@Repository
public interface ExportInvoiceRepository
        extends JpaRepository<ExportInvoice, Integer>, JpaSpecificationExecutor<ExportInvoice> {

    @Query("SELECT e FROM ExportInvoice e WHERE e.surgery.surgeryId = :surgeryId " +
            "AND e.deleted = false " +
            "AND e.invoiceType = com.general.surgerycenter.item.entity.InvoiceType.SURGERY " +
            "ORDER BY e.invoiceId DESC")
    List<ExportInvoice> findAllActiveBySurgeryId(@Param("surgeryId") Integer surgeryId);

    default Optional<ExportInvoice> findActiveBySurgeryId(Integer surgeryId) {
        List<ExportInvoice> list = findAllActiveBySurgeryId(surgeryId);
        return list.isEmpty() ? Optional.empty() : Optional.of(list.get(0));
    }

    List<ExportInvoice> findAllBySurgerySurgeryId(Integer surgeryId);

    @Query("SELECT COUNT(e) > 0 FROM ExportInvoice e " +
            "WHERE e.surgery.surgeryId = :surgeryId " +
            "AND e.deleted = false " +
            "AND e.invoiceType = com.general.surgerycenter.item.entity.InvoiceType.SURGERY")
    boolean existsActiveBySurgeryId(@Param("surgeryId") Integer surgeryId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT e FROM ExportInvoice e WHERE e.invoiceId = :id")
    Optional<ExportInvoice> findByIdForUpdate(@Param("id") Integer id);

    /**
     * ✅ إصلاح bug: بدون collection fetch joins لتجنب MultipleBagFetchException.
     *    الـ collections (items, equipmentUsages, deductions) هتتحمل lazily
     *    بـ @BatchSize(30) — كفاءة كافية (1-3 queries إضافية لكل فاتورة).
     */
    @Query("SELECT DISTINCT e FROM ExportInvoice e " +
            "LEFT JOIN FETCH e.surgery s " +
            "LEFT JOIN FETCH s.patient " +
            "LEFT JOIN FETCH s.doctor " +
            "LEFT JOIN FETCH s.surgeryType " +
            "LEFT JOIN FETCH s.operationRoom " +
            "LEFT JOIN FETCH e.customer " +
            "LEFT JOIN FETCH e.createdBy " +
            "WHERE e.invoiceId = :id")
    Optional<ExportInvoice> findByIdWithEverything(@Param("id") Integer id);

    /**
     * ✅ إصلاح N+1: batch fetch لكل الـ invoices في طلب واحد.
     */
    @Query("SELECT DISTINCT e FROM ExportInvoice e " +
            "LEFT JOIN FETCH e.surgery s " +
            "LEFT JOIN FETCH s.patient " +
            "LEFT JOIN FETCH s.doctor " +
            "LEFT JOIN FETCH s.surgeryType " +
            "LEFT JOIN FETCH s.operationRoom " +
            "LEFT JOIN FETCH e.customer " +
            "LEFT JOIN FETCH e.createdBy " +
            "WHERE e.invoiceId IN :ids")
    List<ExportInvoice> findAllByIdsWithAssociations(@Param("ids") List<Integer> ids);

    @Query("SELECT s FROM Surgery s " +
            "LEFT JOIN FETCH s.patient " +
            "LEFT JOIN FETCH s.doctor " +
            "LEFT JOIN FETCH s.surgeryType " +
            "LEFT JOIN FETCH s.operationRoom " +
            "LEFT JOIN FETCH s.recoveryRoom " +
            "WHERE s.surgeryStatus IN :includedStatuses AND " +
            "s.deleted = false AND " +
            "NOT EXISTS (SELECT 1 FROM ExportInvoice e " +
            "            WHERE e.surgery.surgeryId = s.surgeryId " +
            "            AND e.deleted = false " +
            "            AND e.invoiceType = com.general.surgerycenter.item.entity.InvoiceType.SURGERY) " +
            "ORDER BY s.surgeryDate DESC, s.surgeryId DESC")
    List<Surgery> findAvailableSurgeriesForDispense(
            @Param("includedStatuses") List<SurgeryStatus> includedStatuses);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("DELETE FROM ExportInvoice e WHERE e.invoiceId = :invoiceId")
    void hardDeleteById(@Param("invoiceId") Integer invoiceId);

    @Query("""
        SELECT COALESCE(SUM(e.totalAmount), 0)
        FROM ExportInvoice e
        WHERE e.deleted = false AND e.exportDate BETWEEN :from AND :to
    """)
    BigDecimal sumWarehouseRevenue(@Param("from") LocalDate from, @Param("to") LocalDate to);

    @Query("""
        SELECT COUNT(e) FROM ExportInvoice e
        WHERE e.deleted = false AND e.exportDate BETWEEN :from AND :to
    """)
    long countWarehouseInvoices(@Param("from") LocalDate from, @Param("to") LocalDate to);

    @Query("""
        SELECT COALESCE(SUM(d.profit), 0)
        FROM ExportInvoice e
        JOIN e.items i
        JOIN i.deductions d
        WHERE e.deleted = false
          AND e.exportDate BETWEEN :from AND :to
          AND d.status = com.general.surgerycenter.item.entity.DeductionStatus.ACTIVE
    """)
    BigDecimal sumWarehouseProfit(@Param("from") LocalDate from, @Param("to") LocalDate to);

    @Query(value = """
        SELECT DATE_FORMAT(e.export_date, '%Y-%m') AS ym,
               COALESCE(SUM(e.total_amount), 0)
        FROM export_invoice e
        WHERE e.deleted = 0 AND e.export_date BETWEEN :from AND :to
        GROUP BY DATE_FORMAT(e.export_date, '%Y-%m')
        ORDER BY ym
    """, nativeQuery = true)
    List<Object[]> sumWarehouseByMonth(@Param("from") LocalDate from, @Param("to") LocalDate to);

    @Query("""
        SELECT COALESCE(SUM(e.totalAmount), 0)
        FROM ExportInvoice e
        WHERE e.deleted = false
          AND e.invoiceType = com.general.surgerycenter.item.entity.InvoiceType.SURGERY
          AND e.exportDate BETWEEN :from AND :to
    """)
    BigDecimal sumSurgeryRevenue(@Param("from") LocalDate from, @Param("to") LocalDate to);

    @Query("""
        SELECT COALESCE(SUM(e.totalAmount), 0)
        FROM ExportInvoice e
        WHERE e.deleted = false
          AND e.invoiceType = com.general.surgerycenter.item.entity.InvoiceType.FREE_SALE
          AND e.exportDate BETWEEN :from AND :to
    """)
    BigDecimal sumFreeSaleRevenue(@Param("from") LocalDate from, @Param("to") LocalDate to);

    @Query("""
        SELECT COUNT(e) FROM ExportInvoice e
        WHERE e.deleted = false
          AND e.invoiceType = com.general.surgerycenter.item.entity.InvoiceType.SURGERY
          AND e.exportDate BETWEEN :from AND :to
    """)
    long countSurgeryInvoices(@Param("from") LocalDate from, @Param("to") LocalDate to);

    @Query("""
        SELECT COUNT(e) FROM ExportInvoice e
        WHERE e.deleted = false
          AND e.invoiceType = com.general.surgerycenter.item.entity.InvoiceType.FREE_SALE
          AND e.exportDate BETWEEN :from AND :to
    """)
    long countFreeSaleInvoices(@Param("from") LocalDate from, @Param("to") LocalDate to);

    @Query(value = """
        SELECT DATE_FORMAT(e.export_date, '%Y-%m') AS ym,
               COALESCE(SUM(CASE WHEN e.invoice_type = 'SURGERY'   THEN e.total_amount ELSE 0 END), 0) AS surgery_total,
               COALESCE(SUM(CASE WHEN e.invoice_type = 'FREE_SALE' THEN e.total_amount ELSE 0 END), 0) AS free_sale_total
        FROM export_invoice e
        WHERE e.deleted = 0 AND e.export_date BETWEEN :from AND :to
        GROUP BY DATE_FORMAT(e.export_date, '%Y-%m')
        ORDER BY ym
    """, nativeQuery = true)
    List<Object[]> sumWarehouseByTypeAndMonth(@Param("from") LocalDate from, @Param("to") LocalDate to);

    @Query("""
        SELECT COALESCE(SUM(d.profit), 0)
        FROM ExportInvoice e
        JOIN e.items i
        JOIN i.deductions d
        WHERE e.deleted = false
          AND e.invoiceType = com.general.surgerycenter.item.entity.InvoiceType.SURGERY
          AND e.exportDate BETWEEN :from AND :to
          AND d.status = com.general.surgerycenter.item.entity.DeductionStatus.ACTIVE
    """)
    BigDecimal sumSurgeryProfit(@Param("from") LocalDate from, @Param("to") LocalDate to);

    @Query("""
        SELECT COALESCE(SUM(d.profit), 0)
        FROM ExportInvoice e
        JOIN e.items i
        JOIN i.deductions d
        WHERE e.deleted = false
          AND e.invoiceType = com.general.surgerycenter.item.entity.InvoiceType.FREE_SALE
          AND e.exportDate BETWEEN :from AND :to
          AND d.status = com.general.surgerycenter.item.entity.DeductionStatus.ACTIVE
    """)
    BigDecimal sumFreeSaleProfit(@Param("from") LocalDate from, @Param("to") LocalDate to);

    @Query("""
        SELECT COALESCE(SUM(d.capitalUsed), 0)
        FROM ExportInvoice e
        JOIN e.items i
        JOIN i.deductions d
        WHERE e.deleted = false
          AND e.exportDate BETWEEN :from AND :to
          AND d.status = com.general.surgerycenter.item.entity.DeductionStatus.ACTIVE
    """)
    BigDecimal sumCogs(@Param("from") LocalDate from, @Param("to") LocalDate to);

    @Query(value = """
        SELECT e FROM ExportInvoice e
        JOIN FETCH e.surgery s
        JOIN FETCH s.patient
        LEFT JOIN FETCH s.doctor
        LEFT JOIN FETCH s.surgeryType
        LEFT JOIN FETCH s.operationRoom
        WHERE e.deleted = false AND e.exportDate BETWEEN :from AND :to
        ORDER BY e.exportDate DESC, e.invoiceId DESC
    """,
            countQuery = """
        SELECT COUNT(e) FROM ExportInvoice e
        WHERE e.deleted = false AND e.exportDate BETWEEN :from AND :to
    """)
    Page<ExportInvoice> findActiveByExportDateBetweenPaged(
            @Param("from") LocalDate from, @Param("to") LocalDate to, Pageable pageable);

    @Query("""
        SELECT ei.exportInvoice.invoiceId, COUNT(ei)
        FROM ExportInvoiceItem ei
        WHERE ei.exportInvoice.invoiceId IN :ids
        GROUP BY ei.exportInvoice.invoiceId
    """)
    List<Object[]> countItemsByInvoiceIds(@Param("ids") List<Integer> ids);

    @Query("""
        SELECT eu.exportInvoice.invoiceId, COUNT(eu)
        FROM ExportInvoiceEquipment eu
        WHERE eu.exportInvoice.invoiceId IN :ids
        GROUP BY eu.exportInvoice.invoiceId
    """)
    List<Object[]> countEquipmentByInvoiceIds(@Param("ids") List<Integer> ids);

    @Query("SELECT COUNT(e) FROM ExportInvoice e " +
            "WHERE e.customer.customerId = :customerId " +
            "AND e.invoiceType = com.general.surgerycenter.item.entity.InvoiceType.FREE_SALE " +
            "AND e.deleted = false")
    long countFreeSaleInvoicesByCustomerId(@Param("customerId") Integer customerId);

    @Query("""
    SELECT new com.general.surgerycenter.item.response_dto.ExportInvoiceSummaryDTO(
        e.invoiceId, e.exportDate,
        s.surgeryId, p.patientFullName, d.doctorFullName,
        st.surgeryTypeName, opr.roomNumber,
        e.invoiceType,
        c.customerId, e.customerName, e.customerPhone,
        e.totalAmount, cu.username, e.deleted,
        (SELECT COUNT(i) FROM ExportInvoiceItem i WHERE i.exportInvoice = e),
        (SELECT COUNT(eq) FROM ExportInvoiceEquipment eq WHERE eq.exportInvoice = e)
    )
    FROM ExportInvoice e
    LEFT JOIN e.surgery s
    LEFT JOIN s.patient p
    LEFT JOIN s.doctor d
    LEFT JOIN s.surgeryType st
    LEFT JOIN s.operationRoom opr
    LEFT JOIN e.customer c
    LEFT JOIN e.createdBy cu
    WHERE e.invoiceType = :invoiceType
      AND (:showDeleted = true OR e.deleted = false)
      AND (:invoiceId IS NULL OR e.invoiceId = :invoiceId)
      AND (:surgeryId IS NULL OR s.surgeryId = :surgeryId)
      AND (:patientName IS NULL OR LOWER(p.patientFullName) LIKE LOWER(CONCAT('%', :patientName, '%')))
      AND (:doctorName IS NULL OR LOWER(d.doctorFullName) LIKE LOWER(CONCAT('%', :doctorName, '%')))
      AND (:customerName IS NULL OR LOWER(e.customerName) LIKE LOWER(CONCAT('%', :customerName, '%')))
      AND (:fromDate IS NULL OR e.exportDate >= :fromDate)
      AND (:toDate IS NULL OR e.exportDate <= :toDate)
    ORDER BY e.exportDate DESC, e.invoiceId DESC
""")
    Page<ExportInvoiceSummaryDTO> findInvoicesSummary(
            @Param("invoiceType") InvoiceType invoiceType,
            @Param("showDeleted") boolean showDeleted,
            @Param("invoiceId") Integer invoiceId,
            @Param("surgeryId") Integer surgeryId,
            @Param("patientName") String patientName,
            @Param("doctorName") String doctorName,
            @Param("customerName") String customerName,
            @Param("fromDate") LocalDate fromDate,
            @Param("toDate") LocalDate toDate,
            Pageable pageable);

    @Query("SELECT COUNT(e) FROM ExportInvoice e WHERE e.customer.customerId = :customerId")
    long countAllByCustomerId(@Param("customerId") Integer customerId);

    // ✨ جديد: عدد الفواتير الملغاة لعميل معين
    @Query("SELECT COUNT(e) FROM ExportInvoice e " +
            "WHERE e.customer.customerId = :customerId AND e.deleted = true")
    long countDeletedByCustomerId(@Param("customerId") Integer customerId);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("UPDATE ExportInvoice e SET e.customer = null WHERE e.customer.customerId = :customerId")
    void detachCustomerFromInvoices(@Param("customerId") Integer customerId);
    /**
     * ✨ جديد: كل العمليات (بدون فلتر NOT EXISTS)
     *    يُستخدم في شاشة الصرف الجديدة — يعرض العمليات مع فلتر hidden
     */
    @Query("SELECT s FROM Surgery s " +
            "LEFT JOIN FETCH s.patient " +
            "LEFT JOIN FETCH s.doctor " +
            "LEFT JOIN FETCH s.surgeryType " +
            "LEFT JOIN FETCH s.operationRoom " +
            "LEFT JOIN FETCH s.recoveryRoom " +
            "WHERE s.surgeryStatus IN :includedStatuses " +
            "AND s.deleted = false " +
            "ORDER BY s.surgeryDate DESC, s.surgeryId DESC")
    List<Surgery> findAllSurgeriesForDispense(
            @Param("includedStatuses") List<SurgeryStatus> includedStatuses);

    /**
     * ✨ جديد: جلب فواتير الصرف النشطة لعمليات متعددة (batch query)
     *    بدل N+1 query في getAvailableSurgeriesForDispense
     */
    @Query("SELECT e FROM ExportInvoice e " +
            "WHERE e.surgery.surgeryId IN :surgeryIds " +
            "AND e.deleted = false " +
            "AND e.invoiceType = com.general.surgerycenter.item.entity.InvoiceType.SURGERY")
    List<ExportInvoice> findActiveBySurgeryIds(
            @Param("surgeryIds") List<Integer> surgeryIds);
}
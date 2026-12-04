package com.general.surgerycenter.item.repository;

import com.general.surgerycenter.item.entity.DeductionStatus;
import com.general.surgerycenter.item.entity.ExportBatchDeduction;
import com.general.surgerycenter.item.entity.ItemBatch;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;

@Repository
public interface ExportBatchDeductionRepository extends JpaRepository<ExportBatchDeduction, Integer> {

    List<ExportBatchDeduction> findByInvoiceItemInvoiceItemId(Integer invoiceItemId);
    List<ExportBatchDeduction> findByBatchBatchId(Integer batchId);

    boolean existsByBatchAndStatus(ItemBatch batch, DeductionStatus status);
    boolean existsByBatch(ItemBatch batch);

    /**
     * ✨ bulk check — بدل N+1 في updateInvoice
     * يرجع IDs الـ batches اللي عندها deductions (ACTIVE أو REVERSED)
     *
     * ⚠️ ملاحظة: بقت مش مستخدمة في updateInvoice — شوف
     *    findBatchIdsWithDeductionsByStatus بدل منها.
     *    لسه بنستخدمها في deleteAllInvoicesForSurgery (فحص محافظ).
     */
    @Query("SELECT DISTINCT d.batch.batchId FROM ExportBatchDeduction d " +
            "WHERE d.batch.batchId IN :batchIds")
    Set<Integer> findBatchIdsWithDeductions(@Param("batchIds") List<Integer> batchIds);

    // ═══════════════════════════════════════════════════════════════════
    // ✨ جديد — فلترة بالـ status (لحل مشكلة تعديل فاتورة الشراء)
    // ═══════════════════════════════════════════════════════════════════

    /**
     * يرجع IDs الدفعات اللي عندها deductions بحالة معينة.
     *
     * الاستخدام الرئيسي:
     *   - updateInvoice → فحص ACTIVE فقط (مش blockers)
     *     لأن الـ REVERSED = صرفية ملغاة، مش لازم يحجب التعديل
     */
    @Query("SELECT DISTINCT d.batch.batchId FROM ExportBatchDeduction d " +
            "WHERE d.batch.batchId IN :batchIds AND d.status = :status")
    List<Integer> findBatchIdsWithDeductionsByStatus(
            @Param("batchIds") List<Integer> batchIds,
            @Param("status") DeductionStatus status);

    /**
     * يمسح deductions مرتبطة بدفعات معينة وحالة معينة.
     *
     * الاستخدام الرئيسي:
     *   - updateInvoice → مسح الـ REVERSED قبل حذف الدفعات
     *     (آمن لأن الصرفيات المرتبطة دي متلغية أصلاً)
     */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("DELETE FROM ExportBatchDeduction d " +
            "WHERE d.batch.batchId IN :batchIds AND d.status = :status")
    void deleteByBatchIdInAndStatus(
            @Param("batchIds") List<Integer> batchIds,
            @Param("status") DeductionStatus status);

    // ═══════════════════════════════════════════════════════════════════

    /**
     * ✅ 3 arguments فقط — ACTIVE status مضمن في الـ Query.
     */
    @Query("SELECT COALESCE(SUM(d.profit), 0) FROM ExportBatchDeduction d " +
            "JOIN d.invoiceItem ii " +
            "JOIN ii.exportInvoice ei " +
            "WHERE d.status = com.general.surgerycenter.item.entity.DeductionStatus.ACTIVE " +
            "AND (:fromDate IS NULL OR ei.exportDate >= :fromDate) " +
            "AND (:toDate IS NULL OR ei.exportDate <= :toDate) " +
            "AND (:itemId IS NULL OR ii.item.itemId = :itemId)")
    BigDecimal sumProfitByCriteria(@Param("fromDate") LocalDate fromDate,
                                   @Param("toDate") LocalDate toDate,
                                   @Param("itemId") Integer itemId);

    /**
     * ✅ 3 arguments فقط — ACTIVE status مضمن في الـ Query.
     */
    @Query("SELECT COALESCE(SUM(ii.unitPrice * d.quantityDeducted), 0) FROM ExportBatchDeduction d " +
            "JOIN d.invoiceItem ii " +
            "JOIN ii.exportInvoice ei " +
            "WHERE d.status = com.general.surgerycenter.item.entity.DeductionStatus.ACTIVE " +
            "AND (:fromDate IS NULL OR ei.exportDate >= :fromDate) " +
            "AND (:toDate IS NULL OR ei.exportDate <= :toDate) " +
            "AND (:itemId IS NULL OR ii.item.itemId = :itemId)")
    BigDecimal sumRevenueByCriteria(@Param("fromDate") LocalDate fromDate,
                                    @Param("toDate") LocalDate toDate,
                                    @Param("itemId") Integer itemId);

    // ✨ إصلاح StaleStateException
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("DELETE FROM ExportBatchDeduction d WHERE d.invoiceItem.exportInvoice.invoiceId = :invoiceId")
    void deleteByInvoiceItemExportInvoiceInvoiceId(@Param("invoiceId") Integer invoiceId);
}
package com.general.surgerycenter.inventory.repository;

import com.general.surgerycenter.inventory.entity.Inventory;
import com.general.surgerycenter.inventory.entity.InventoryReferenceType;
import com.general.surgerycenter.inventory.entity.TransactionType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

@Repository
public interface InventoryRepository extends JpaRepository<Inventory, Integer>,
        JpaSpecificationExecutor<Inventory> {

    List<Inventory> findByBatchBatchId(Integer batchId);

    List<Inventory> findByBatchBatchIdAndTransactionType(Integer batchId, TransactionType transactionType);

    /* ═══════════ الهالك (write-offs) ═══════════ */

    @Query("SELECT COALESCE(SUM(i.quantity * i.unitCostSnapshot), 0) FROM Inventory i " +
            "WHERE i.referenceType = com.general.surgerycenter.inventory.entity.InventoryReferenceType.BATCH_EXPIRED " +
            "AND (:fromDate IS NULL OR i.transactionDate >= :fromDate) " +
            "AND (:toDate IS NULL OR i.transactionDate <= :toDate)")
    BigDecimal sumWriteOffLossByCriteria(@Param("fromDate") LocalDate fromDate,
                                         @Param("toDate") LocalDate toDate);

    @Query("SELECT COUNT(i) FROM Inventory i " +
            "WHERE i.referenceType = com.general.surgerycenter.inventory.entity.InventoryReferenceType.BATCH_EXPIRED " +
            "AND (:fromDate IS NULL OR i.transactionDate >= :fromDate) " +
            "AND (:toDate IS NULL OR i.transactionDate <= :toDate)")
    long countWriteOffsByCriteria(@Param("fromDate") LocalDate fromDate,
                                  @Param("toDate") LocalDate toDate);

    /**
     * ✨ مصحح: إجمالي خسائر الهالك مجمّعة شهرياً.
     *    التغيير الأساسي: بدل BETWEEN :from AND :to (اللي بترجع صفر لما تبقى null)
     *    استخدمنا conditional predicates.
     *
     *    Returns: [0]=YYYY-MM, [1]=total_loss, [2]=write_off_count
     */
    @Query(value = "SELECT DATE_FORMAT(i.transaction_date, '%Y-%m') AS ym, " +
            "COALESCE(SUM(i.quantity * i.unit_cost_snapshot), 0) AS total_loss, " +
            "COUNT(i.transaction_id) AS write_off_count " +
            "FROM inventory i " +
            "WHERE i.reference_type = 'BATCH_EXPIRED' " +
            "AND (:from IS NULL OR i.transaction_date >= :from) " +
            "AND (:to   IS NULL OR i.transaction_date <= :to) " +
            "GROUP BY DATE_FORMAT(i.transaction_date, '%Y-%m') " +
            "ORDER BY ym",
            nativeQuery = true)
    List<Object[]> sumWriteOffStatsByMonth(@Param("from") LocalDate from,
                                           @Param("to") LocalDate to);

    @EntityGraph(attributePaths = {"batch", "batch.item", "createdBy"})
    @Query("SELECT i FROM Inventory i " +
            "WHERE i.referenceType = com.general.surgerycenter.inventory.entity.InventoryReferenceType.BATCH_EXPIRED " +
            "AND (:fromDate IS NULL OR i.transactionDate >= :fromDate) " +
            "AND (:toDate IS NULL OR i.transactionDate <= :toDate)")
    Page<Inventory> findWriteOffMovements(@Param("fromDate") LocalDate fromDate,
                                          @Param("toDate") LocalDate toDate,
                                          Pageable pageable);

    /* ═══════════ حذف جماعي ═══════════ */

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("DELETE FROM Inventory i WHERE i.referenceType IN :types AND i.referenceId = :referenceId")
    void deleteByReferenceTypeInAndReferenceId(
            @Param("types") List<InventoryReferenceType> types,
            @Param("referenceId") Integer referenceId);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("DELETE FROM Inventory i WHERE i.batch.batchId IN :batchIds")
    void deleteByBatchIds(@Param("batchIds") List<Integer> batchIds);
}
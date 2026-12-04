package com.general.surgerycenter.item.repository;

import com.general.surgerycenter.item.entity.BatchStatus;
import com.general.surgerycenter.item.entity.ItemBatch;
import jakarta.persistence.LockModeType;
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
public interface ItemBatchRepository extends JpaRepository<ItemBatch, Integer>,
        JpaSpecificationExecutor<ItemBatch> {

    /* ═══════════ Locking ═══════════ */

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT b FROM ItemBatch b WHERE b.batchId = :batchId")
    Optional<ItemBatch> findByIdForUpdate(@Param("batchId") Integer batchId);

    /* ═══════════ FEFO ═══════════ */

    @Query("SELECT b FROM ItemBatch b WHERE b.item.itemId = :itemId " +
            "AND b.status = com.general.surgerycenter.item.entity.BatchStatus.ACTIVE " +
            "AND b.expiryDate >= :today " +
            "AND b.quantity > 0 ORDER BY b.expiryDate ASC")
    List<ItemBatch> findAvailableBatchesFEFO(@Param("itemId") Integer itemId,
                                             @Param("today") LocalDate today);

    @Query("SELECT b FROM ItemBatch b WHERE b.item.itemId = :itemId " +
            "ORDER BY " +
            "CASE b.status " +
            "  WHEN com.general.surgerycenter.item.entity.BatchStatus.ACTIVE THEN 0 " +
            "  WHEN com.general.surgerycenter.item.entity.BatchStatus.DEPLETED THEN 1 " +
            "  WHEN com.general.surgerycenter.item.entity.BatchStatus.EXPIRED THEN 2 " +
            "  WHEN com.general.surgerycenter.item.entity.BatchStatus.WRITTEN_OFF THEN 3 " +
            "  ELSE 4 END ASC, " +
            "b.expiryDate ASC, b.batchId ASC")
    List<ItemBatch> findAllBatchesForItem(@Param("itemId") Integer itemId);

    /* ═══════════ الدفعات المنتهية (السكيچولر) ═══════════ */

    @Query("SELECT b FROM ItemBatch b WHERE b.expiryDate < :today " +
            "AND b.status = com.general.surgerycenter.item.entity.BatchStatus.ACTIVE")
    List<ItemBatch> findExpiredActiveBatches(@Param("today") LocalDate today);

    /**
     * ✨ جديد: تحديث جماعي لحالة الدفعات المنتهية → EXPIRED.
     *    يُستخدم في markExpiredBatches بالسكيچولر.
     * @return عدد الصفوف اللي اتحدّثت
     */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("UPDATE ItemBatch b " +
            "SET b.status = com.general.surgerycenter.item.entity.BatchStatus.EXPIRED " +
            "WHERE b.expiryDate < :today " +
            "AND b.quantity > 0 " +
            "AND b.status = com.general.surgerycenter.item.entity.BatchStatus.ACTIVE")
    int markExpiredBatches(@Param("today") LocalDate today);

    /* ═══════════ قريبة من الانتهاء ═══════════ */

    @Query("SELECT b FROM ItemBatch b WHERE b.expiryDate BETWEEN :start AND :end " +
            "AND b.status = com.general.surgerycenter.item.entity.BatchStatus.ACTIVE")
    List<ItemBatch> findExpiringBatches(@Param("start") LocalDate start,
                                        @Param("end") LocalDate end);

    /* ═══════════ الكميات ═══════════ */

    @Query("SELECT COALESCE(SUM(b.quantity), 0) FROM ItemBatch b " +
            "WHERE b.item.itemId = :itemId " +
            "AND b.status = com.general.surgerycenter.item.entity.BatchStatus.ACTIVE " +
            "AND b.expiryDate >= :today")
    BigDecimal getValidAvailableQuantity(@Param("itemId") Integer itemId,
                                         @Param("today") LocalDate today);

    @Query("SELECT COALESCE(SUM(b.quantity), 0) FROM ItemBatch b " +
            "WHERE b.item.itemId = :itemId " +
            "AND b.status IN (com.general.surgerycenter.item.entity.BatchStatus.ACTIVE, " +
            "                 com.general.surgerycenter.item.entity.BatchStatus.EXPIRED)")
    BigDecimal getAnyRemainingQuantity(@Param("itemId") Integer itemId);

    /* ═══════════ رأس المال ═══════════ */

    @Query("SELECT COALESCE(SUM(b.quantity * b.purchasePrice), 0) " +
            "FROM ItemBatch b " +
            "WHERE b.item.itemId = :itemId " +
            "AND b.status = com.general.surgerycenter.item.entity.BatchStatus.ACTIVE " +
            "AND b.expiryDate >= :asOfDate")
    BigDecimal calculateCapitalValueForItem(@Param("itemId") Integer itemId,
                                            @Param("asOfDate") LocalDate asOfDate);

    @Query("SELECT COALESCE(SUM(b.quantity * b.purchasePrice), 0) " +
            "FROM ItemBatch b " +
            "WHERE b.status = com.general.surgerycenter.item.entity.BatchStatus.ACTIVE " +
            "AND b.expiryDate >= :asOfDate")
    BigDecimal calculateTotalCapitalValue(@Param("asOfDate") LocalDate asOfDate);

    /* ═══════════ وجود ═══════════ */

    boolean existsByBatchNumber(String batchNumber);
    boolean existsByItemItemId(Integer itemId);

    /* ═══════════ ✨ الهالك — النسخ المصححة ═══════════ */

    /**
     * ✨ مصحح: الدفعات المنتهية اللي فيها رصيد.
     *    الفلتر اتغير من status = EXPIRED إلى expiryDate < today AND status IN (ACTIVE, EXPIRED)
     *    عشان يمسك الدفعات اللي لسه ما اتحولتش لـ EXPIRED (زي الدفعة 18).
     */
    @Query("SELECT b FROM ItemBatch b " +
            "WHERE b.expiryDate < :today " +
            "AND b.quantity > 0 " +
            "AND b.status IN (com.general.surgerycenter.item.entity.BatchStatus.ACTIVE, " +
            "                 com.general.surgerycenter.item.entity.BatchStatus.EXPIRED) " +
            "ORDER BY b.expiryDate ASC")
    List<ItemBatch> findExpiredBatchesWithStock(@Param("today") LocalDate today);

    /**
     * ✨ مصحح: قيمة الهالك الحالي (نفس الفلتر الجديد).
     */
    @Query("SELECT COALESCE(SUM(b.quantity * b.purchasePrice), 0) " +
            "FROM ItemBatch b " +
            "WHERE b.expiryDate < :today " +
            "AND b.quantity > 0 " +
            "AND b.status IN (com.general.surgerycenter.item.entity.BatchStatus.ACTIVE, " +
            "                 com.general.surgerycenter.item.entity.BatchStatus.EXPIRED)")
    BigDecimal calculateCurrentExpiredStockValue(@Param("today") LocalDate today);

    /**
     * ✨ مصحح: عدد الدفعات المنتهية اللي فيها رصيد (نفس الفلتر الجديد).
     */
    @Query("SELECT COUNT(b) FROM ItemBatch b " +
            "WHERE b.expiryDate < :today " +
            "AND b.quantity > 0 " +
            "AND b.status IN (com.general.surgerycenter.item.entity.BatchStatus.ACTIVE, " +
            "                 com.general.surgerycenter.item.entity.BatchStatus.EXPIRED)")
    long countExpiredBatchesWithStock(@Param("today") LocalDate today);

    /* ═══════════ Bulk FEFO ═══════════ */

    @Query("SELECT b FROM ItemBatch b " +
            "WHERE b.item.itemId IN :itemIds " +
            "AND b.status = com.general.surgerycenter.item.entity.BatchStatus.ACTIVE " +
            "AND b.expiryDate >= :today " +
            "AND b.quantity > 0 " +
            "ORDER BY b.item.itemId ASC, b.expiryDate ASC")
    List<ItemBatch> findAvailableBatchesFEFOForItems(
            @Param("itemIds") List<Integer> itemIds,
            @Param("today") LocalDate today);

    @Query("""
        SELECT b.item.itemId, COALESCE(SUM(b.quantity), 0)
        FROM ItemBatch b
        WHERE b.item.itemId IN :itemIds
          AND b.status = com.general.surgerycenter.item.entity.BatchStatus.ACTIVE
          AND b.expiryDate >= :today
        GROUP BY b.item.itemId
    """)
    List<Object[]> findValidQuantitiesGrouped(
            @Param("itemIds") List<Integer> itemIds,
            @Param("today") LocalDate today);

    /* ═══════════ آخر سعر شراء ═══════════ */

    Optional<ItemBatch> findTopByItemItemIdOrderByReceivedDateDesc(Integer itemId);
}
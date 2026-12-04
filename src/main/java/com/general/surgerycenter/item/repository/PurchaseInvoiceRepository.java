package com.general.surgerycenter.item.repository;

import com.general.surgerycenter.item.entity.PurchaseInvoice;
import com.general.surgerycenter.item.response_dto.PurchaseInvoiceSummaryDTO;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface PurchaseInvoiceRepository
        extends JpaRepository<PurchaseInvoice, Integer>,
        JpaSpecificationExecutor<PurchaseInvoice> {

    // ✅ إصلاح N+1: إضافة JOIN FETCH على it.item
    @Query("SELECT i FROM PurchaseInvoice i " +
            "LEFT JOIN FETCH i.createdBy " +
            "LEFT JOIN FETCH i.items it " +
            "LEFT JOIN FETCH it.item " +
            "WHERE i.purchaseId = :id")
    Optional<PurchaseInvoice> findByIdWithItems(@Param("id") Integer id);

    // ✅ جديد: قفل pessimistic لمنع race في التعديل/الإلغاء/الحذف
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT i FROM PurchaseInvoice i " +
            "LEFT JOIN FETCH i.createdBy " +
            "LEFT JOIN FETCH i.items it " +
            "LEFT JOIN FETCH it.item " +
            "WHERE i.purchaseId = :id")
    Optional<PurchaseInvoice> findByIdWithItemsForUpdate(@Param("id") Integer id);

    @Query("""
        SELECT COALESCE(SUM(p.totalAmount), 0)
        FROM PurchaseInvoice p
        WHERE p.deleted = false AND p.purchaseDate BETWEEN :from AND :to
    """)
    BigDecimal sumTotalBetween(@Param("from") LocalDate from,
                               @Param("to") LocalDate to);

    @Query("""
        SELECT COUNT(p)
        FROM PurchaseInvoice p
        WHERE p.deleted = false AND p.purchaseDate BETWEEN :from AND :to
    """)
    long countBetween(@Param("from") LocalDate from,
                      @Param("to") LocalDate to);

    @Query("""
        SELECT YEAR(p.purchaseDate), MONTH(p.purchaseDate),
               COALESCE(SUM(p.totalAmount), 0), COUNT(p)
        FROM PurchaseInvoice p
        WHERE p.deleted = false AND p.purchaseDate BETWEEN :from AND :to
        GROUP BY YEAR(p.purchaseDate), MONTH(p.purchaseDate)
        ORDER BY YEAR(p.purchaseDate), MONTH(p.purchaseDate)
    """)
    List<Object[]> sumByMonth(@Param("from") LocalDate from,
                              @Param("to") LocalDate to);

    @Query("""
        SELECT new com.general.surgerycenter.item.response_dto.PurchaseInvoiceSummaryDTO(
            p.purchaseId,
            p.purchaseDate,
            p.supplier,
            p.supplierInvoiceNumber,
            p.totalAmount,
            cu.username,
            p.deleted,
            (SELECT COUNT(i) FROM PurchaseInvoiceItem i WHERE i.purchaseInvoice = p)
        )
        FROM PurchaseInvoice p
        LEFT JOIN p.createdBy cu
        WHERE (:supplier IS NULL OR LOWER(p.supplier) LIKE LOWER(CONCAT('%', :supplier, '%')))
          AND (:supplierInvoiceNumber IS NULL OR p.supplierInvoiceNumber LIKE CONCAT('%', :supplierInvoiceNumber, '%'))
          AND (:dateFrom IS NULL OR p.purchaseDate >= :dateFrom)
          AND (:dateTo IS NULL OR p.purchaseDate <= :dateTo)
          AND (:minTotal IS NULL OR p.totalAmount >= :minTotal)
          AND (:maxTotal IS NULL OR p.totalAmount <= :maxTotal)
          AND (:deleted IS NULL OR p.deleted = :deleted)
          AND (:createdBy IS NULL OR LOWER(cu.username) LIKE LOWER(CONCAT('%', :createdBy, '%')))
          AND (:itemId IS NULL OR EXISTS (
              SELECT 1 FROM PurchaseInvoiceItem pi
              WHERE pi.purchaseInvoice = p AND pi.item.itemId = :itemId
          ))
        ORDER BY p.purchaseDate DESC, p.purchaseId DESC
    """)
    Page<PurchaseInvoiceSummaryDTO> findSummaries(
            @Param("supplier") String supplier,
            @Param("supplierInvoiceNumber") String supplierInvoiceNumber,
            @Param("dateFrom") LocalDate dateFrom,
            @Param("dateTo") LocalDate dateTo,
            @Param("minTotal") BigDecimal minTotal,
            @Param("maxTotal") BigDecimal maxTotal,
            @Param("itemId") Integer itemId,
            @Param("deleted") Boolean deleted,
            @Param("createdBy") String createdBy,
            Pageable pageable);
}
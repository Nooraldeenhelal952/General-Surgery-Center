package com.general.surgerycenter.item.repository;

import com.general.surgerycenter.item.entity.Item;
import com.general.surgerycenter.item.response_dto.ItemPickerDTO;
import com.general.surgerycenter.item.response_dto.ItemSummaryDTO;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;

@Repository
public interface ItemRepository extends JpaRepository<Item, Integer>, JpaSpecificationExecutor<Item> {

    boolean existsByUnitTypeUnitTypeId(Integer unitTypeId);
    boolean existsByCategoryCategoryId(Integer categoryId);
    boolean existsByTypeTypeId(Integer typeId);

    // ✅ اتغير من Boolean → boolean
    boolean existsByItemNameIgnoreCase(String itemName);

    // ═══════════════════════════════════════════════════════════
    //  ✅ findLowStockItems — FQCN للـ enum + >= بدل >
    //  (متسقة مع ItemBatchRepository.getValidAvailableQuantity)
    // ═══════════════════════════════════════════════════════════
    @Query("""
        SELECT i FROM Item i
        WHERE i.isActive = true
          AND (SELECT COALESCE(SUM(b.quantity), 0) FROM ItemBatch b
               WHERE b.item.itemId = i.itemId
                 AND b.status = com.general.surgerycenter.item.entity.BatchStatus.ACTIVE
                 AND b.expiryDate >= :today)
              <= COALESCE(i.reorderLevel, 0)
    """)
    List<Item> findLowStockItems(@Param("today") LocalDate today);

    // ═══════════════════════════════════════════════════════════
    //  Search-lite للـ autocomplete
    // ═══════════════════════════════════════════════════════════
    @Query("""
        SELECT new com.general.surgerycenter.item.response_dto.ItemPickerDTO(
            i.itemId, i.itemName
        )
        FROM Item i
        WHERE i.isActive = true
          AND LOWER(i.itemName) LIKE LOWER(CONCAT('%', :query, '%'))
        ORDER BY i.itemName
    """)
    List<ItemPickerDTO> searchLite(@Param("query") String query, Pageable pageable);

    // ═══════════════════════════════════════════════════════════
    //  Low-stock مع quantity — query واحد (بدون N+1)
    // ═══════════════════════════════════════════════════════════
    @Query("""
        SELECT new com.general.surgerycenter.item.response_dto.ItemSummaryDTO(
            i.itemId, i.itemName,
            i.category.categoryId, i.category.categoryName,
            i.type.typeId, i.type.typeName,
            i.unitType.unitTypeId, i.unitType.unitName,
            i.shelfLifeValue, i.shelfLifeUnit,
            i.reorderLevel, i.isActive,
            (SELECT COALESCE(SUM(b.quantity), 0) FROM ItemBatch b
             WHERE b.item.itemId = i.itemId
               AND b.status = com.general.surgerycenter.item.entity.BatchStatus.ACTIVE
               AND b.expiryDate >= :today)
        )
        FROM Item i
        LEFT JOIN i.category
        LEFT JOIN i.type
        LEFT JOIN i.unitType
        WHERE i.isActive = true
          AND (SELECT COALESCE(SUM(b.quantity), 0) FROM ItemBatch b
               WHERE b.item.itemId = i.itemId
                 AND b.status = com.general.surgerycenter.item.entity.BatchStatus.ACTIVE
                 AND b.expiryDate >= :today) <= COALESCE(i.reorderLevel, 0)
    """)
    List<ItemSummaryDTO> findLowStockWithQuantity(@Param("today") LocalDate today);


    // ═══════════════════════════════════════════════════════════
//  ✅ أصناف منتهية (رصيد صالح = 0) لكن عندها تاريخ دفعات
//  → للاستخدام في "إضافة كل الأصناف المنتهية للفاتورة"
// ═══════════════════════════════════════════════════════════
    @Query("""
    SELECT new com.general.surgerycenter.item.response_dto.ItemSummaryDTO(
        i.itemId, i.itemName,
        i.category.categoryId, i.category.categoryName,
        i.type.typeId, i.type.typeName,
        i.unitType.unitTypeId, i.unitType.unitName,
        i.shelfLifeValue, i.shelfLifeUnit,
        i.reorderLevel, i.isActive,
        (SELECT COALESCE(SUM(b.quantity), 0) FROM ItemBatch b
         WHERE b.item.itemId = i.itemId
           AND b.status = com.general.surgerycenter.item.entity.BatchStatus.ACTIVE
           AND b.expiryDate >= :today)
    )
    FROM Item i
    LEFT JOIN i.category
    LEFT JOIN i.type
    LEFT JOIN i.unitType
    WHERE i.isActive = true
      AND EXISTS (
          SELECT 1 FROM ItemBatch b2 WHERE b2.item = i
      )
      AND (SELECT COALESCE(SUM(b.quantity), 0) FROM ItemBatch b
           WHERE b.item.itemId = i.itemId
             AND b.status = com.general.surgerycenter.item.entity.BatchStatus.ACTIVE
             AND b.expiryDate >= :today) <= 0
    ORDER BY i.itemName
""")
    List<ItemSummaryDTO> findOutOfStockWithHistory(@Param("today") LocalDate today);

    // ═══════════════════════════════════════════════════════════
//  ✅ أصناف على وشك النفاد (0 < الرصيد ≤ حد إعادة الطلب)
//  → للاستخدام في "إضافة كل الأصناف على وشك النفاد للفاتورة"
// ═══════════════════════════════════════════════════════════
    @Query("""
    SELECT new com.general.surgerycenter.item.response_dto.ItemSummaryDTO(
        i.itemId, i.itemName,
        i.category.categoryId, i.category.categoryName,
        i.type.typeId, i.type.typeName,
        i.unitType.unitTypeId, i.unitType.unitName,
        i.shelfLifeValue, i.shelfLifeUnit,
        i.reorderLevel, i.isActive,
        (SELECT COALESCE(SUM(b.quantity), 0) FROM ItemBatch b
         WHERE b.item.itemId = i.itemId
           AND b.status = com.general.surgerycenter.item.entity.BatchStatus.ACTIVE
           AND b.expiryDate >= :today)
    )
    FROM Item i
    LEFT JOIN i.category
    LEFT JOIN i.type
    LEFT JOIN i.unitType
    WHERE i.isActive = true
      AND (SELECT COALESCE(SUM(b.quantity), 0) FROM ItemBatch b
           WHERE b.item.itemId = i.itemId
             AND b.status = com.general.surgerycenter.item.entity.BatchStatus.ACTIVE
             AND b.expiryDate >= :today) > 0
      AND (SELECT COALESCE(SUM(b.quantity), 0) FROM ItemBatch b
           WHERE b.item.itemId = i.itemId
             AND b.status = com.general.surgerycenter.item.entity.BatchStatus.ACTIVE
             AND b.expiryDate >= :today) <= COALESCE(i.reorderLevel, 0)
    ORDER BY i.itemName
""")
    List<ItemSummaryDTO> findLowStockNonZeroWithQuantity(@Param("today") LocalDate today);
}
package com.general.surgerycenter.inventory.specification;

import com.general.surgerycenter.inventory.entity.Inventory;
import com.general.surgerycenter.inventory.entity.InventoryReferenceType;
import com.general.surgerycenter.inventory.entity.TransactionType;
import com.general.surgerycenter.item.entity.Item;
import com.general.surgerycenter.item.entity.ItemBatch;
import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.jpa.domain.Specification;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

public class InventorySpecification {

    public static Specification<Inventory> filterTransactions(
            Integer batchId,
            TransactionType transactionType,
            LocalDate fromDate,
            LocalDate toDate,
            Integer itemId
    ) {
        return (root, query, criteriaBuilder) -> {
            List<Predicate> predicates = new ArrayList<>();

            // ✅ Explicit Join مرة واحدة للـ batch
            Join<Inventory, ItemBatch> batchJoin = root.join("batch", JoinType.INNER);

            // ✅ فلتر رقم الدفعة
            if (batchId != null) {
                predicates.add(criteriaBuilder.equal(batchJoin.get("batchId"), batchId));
            }

            // ✅ فلتر نوع الحركة
            if (transactionType != null) {
                predicates.add(criteriaBuilder.equal(root.get("transactionType"), transactionType));
            }

            // ✅ فلتر التاريخ من
            if (fromDate != null) {
                predicates.add(criteriaBuilder.greaterThanOrEqualTo(
                        root.get("transactionDate"), fromDate));
            }

            // ✅ فلتر التاريخ إلى
            if (toDate != null) {
                predicates.add(criteriaBuilder.lessThanOrEqualTo(
                        root.get("transactionDate"), toDate));
            }

            // ✅ فلتر الصنف — explicit join من batch
            if (itemId != null) {
                Join<ItemBatch, Item> itemJoin = batchJoin.join("item", JoinType.INNER);
                predicates.add(criteriaBuilder.equal(itemJoin.get("itemId"), itemId));
            }

            return criteriaBuilder.and(predicates.toArray(new Predicate[0]));
        };
    }

    /**
     * ✅ جديد: فلتر إضافي حسب نوع المرجع (اختياري)
     */
    public static Specification<Inventory> filterByReferenceType(
            InventoryReferenceType referenceType,
            Integer referenceId) {
        return (root, query, criteriaBuilder) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (referenceType != null) {
                predicates.add(criteriaBuilder.equal(root.get("referenceType"), referenceType));
            }
            if (referenceId != null) {
                predicates.add(criteriaBuilder.equal(root.get("referenceId"), referenceId));
            }
            return criteriaBuilder.and(predicates.toArray(new Predicate[0]));
        };
    }
}
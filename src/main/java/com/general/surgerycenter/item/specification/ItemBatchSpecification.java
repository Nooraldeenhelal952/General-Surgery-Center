package com.general.surgerycenter.item.specification;

import com.general.surgerycenter.config.LikeEscapeUtil;
import com.general.surgerycenter.item.entity.BatchStatus;
import com.general.surgerycenter.item.entity.ItemBatch;
import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.jpa.domain.Specification;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

public class ItemBatchSpecification {

    public static Specification<ItemBatch> filterBatches(
            String batchNumber,
            Integer itemId,
            BatchStatus status,
            LocalDate expiryFrom,
            LocalDate expiryTo
    ) {
        return (root, query, criteriaBuilder) -> {
            List<Predicate> predicates = new ArrayList<>();

            if (batchNumber != null && !batchNumber.trim().isEmpty()) {
                predicates.add(criteriaBuilder.like(
                        criteriaBuilder.lower(root.get("batchNumber")),
                        "%" + LikeEscapeUtil.escape(batchNumber.trim().toLowerCase()) + "%",
                        LikeEscapeUtil.ESCAPE_CHAR
                ));
            }

            if (itemId != null) {
                Join<Object, Object> itemJoin = root.join("item");
                predicates.add(criteriaBuilder.equal(itemJoin.get("itemId"), itemId));
            }

            if (status != null) {
                predicates.add(criteriaBuilder.equal(root.get("status"), status));
            }

            if (expiryFrom != null) {
                predicates.add(criteriaBuilder.greaterThanOrEqualTo(root.get("expiryDate"), expiryFrom));
            }
            if (expiryTo != null) {
                predicates.add(criteriaBuilder.lessThanOrEqualTo(root.get("expiryDate"), expiryTo));
            }

            return criteriaBuilder.and(predicates.toArray(new Predicate[0]));
        };
    }
}
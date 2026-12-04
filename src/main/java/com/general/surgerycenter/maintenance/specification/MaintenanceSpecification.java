package com.general.surgerycenter.maintenance.specification;

import com.general.surgerycenter.maintenance.entity.MaintenanceRecord;
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.jpa.domain.Specification;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

public class MaintenanceSpecification {

    public static Specification<MaintenanceRecord> filter(
            LocalDate from, LocalDate to, String typeName, Integer roomId) {

        return (root, query, cb) -> {

            // ✅ Fetch relations only for content queries (not count query)
            //    ManyToOne فقط — آمن مع pagination
            if (query != null
                    && query.getResultType() != Long.class
                    && query.getResultType() != long.class) {
                root.fetch("maintenanceType", JoinType.LEFT);
                root.fetch("room", JoinType.LEFT);
            }

            List<Predicate> predicates = new ArrayList<>();

            if (from != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("maintenanceDate"), from));
            }
            if (to != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("maintenanceDate"), to));
            }

            if (typeName != null && !typeName.trim().isEmpty()) {
                predicates.add(cb.like(
                        cb.lower(root.get("maintenanceType").get("name")),
                        "%" + typeName.trim().toLowerCase() + "%"));
            }

            if (roomId != null) {
                predicates.add(cb.equal(root.get("room").get("roomId"), roomId));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }
}
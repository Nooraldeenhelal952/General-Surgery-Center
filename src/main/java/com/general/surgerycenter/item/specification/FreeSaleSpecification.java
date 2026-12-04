package com.general.surgerycenter.item.specification;

import com.general.surgerycenter.config.LikeEscapeUtil;
import com.general.surgerycenter.item.entity.ExportInvoice;
import com.general.surgerycenter.item.entity.InvoiceType;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.jpa.domain.Specification;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

public class FreeSaleSpecification {

    public static Specification<ExportInvoice> filter(
            Integer invoiceId,
            String customerName,
            LocalDate exportDateFrom,
            LocalDate exportDateTo,
            Boolean showDeleted) {

        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            predicates.add(cb.equal(root.get("invoiceType"), InvoiceType.FREE_SALE));

            if (showDeleted == null || !showDeleted) {
                predicates.add(cb.isFalse(root.get("deleted")));
            }

            if (invoiceId != null) {
                predicates.add(cb.equal(root.get("invoiceId"), invoiceId));
            }

            if (customerName != null && !customerName.trim().isEmpty()) {
                predicates.add(cb.like(
                        cb.lower(root.get("customerName")),
                        "%" + LikeEscapeUtil.escape(customerName.trim().toLowerCase()) + "%",
                        LikeEscapeUtil.ESCAPE_CHAR
                ));
            }

            if (exportDateFrom != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("exportDate"), exportDateFrom));
            }
            if (exportDateTo != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("exportDate"), exportDateTo));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }
}
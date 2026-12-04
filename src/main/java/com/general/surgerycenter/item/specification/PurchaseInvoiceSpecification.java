package com.general.surgerycenter.item.specification;

import com.general.surgerycenter.config.LikeEscapeUtil;
import com.general.surgerycenter.item.entity.PurchaseInvoice;
import com.general.surgerycenter.item.entity.PurchaseInvoiceItem;
import com.general.surgerycenter.user.entity.UserAccount;
import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.lang.Nullable;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

public class PurchaseInvoiceSpecification {

    public static Specification<PurchaseInvoice> filterPurchaseInvoices(
            @Nullable String supplier,
            @Nullable String supplierInvoiceNumber,
            @Nullable LocalDate dateFrom,
            @Nullable LocalDate dateTo,
            @Nullable BigDecimal minTotal,
            @Nullable BigDecimal maxTotal,
            @Nullable Integer itemId,
            @Nullable Boolean deleted,
            @Nullable String createdBy) {

        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            if (supplier != null && !supplier.trim().isEmpty()) {
                predicates.add(cb.like(
                        cb.lower(root.get("supplier")),
                        "%" + LikeEscapeUtil.escape(supplier.trim().toLowerCase()) + "%",
                        LikeEscapeUtil.ESCAPE_CHAR
                ));
            }

            if (supplierInvoiceNumber != null && !supplierInvoiceNumber.trim().isEmpty()) {
                predicates.add(cb.like(
                        root.get("supplierInvoiceNumber"),
                        "%" + LikeEscapeUtil.escape(supplierInvoiceNumber.trim()) + "%",
                        LikeEscapeUtil.ESCAPE_CHAR
                ));
            }

            if (dateFrom != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("purchaseDate"), dateFrom));
            }
            if (dateTo != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("purchaseDate"), dateTo));
            }
            if (minTotal != null && minTotal.compareTo(BigDecimal.ZERO) > 0) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("totalAmount"), minTotal));
            }
            if (maxTotal != null && maxTotal.compareTo(BigDecimal.ZERO) > 0) {
                predicates.add(cb.lessThanOrEqualTo(root.get("totalAmount"), maxTotal));
            }

            if (itemId != null && itemId > 0) {
                Join<PurchaseInvoice, PurchaseInvoiceItem> itemsJoin = root.join("items", JoinType.INNER);
                predicates.add(cb.equal(itemsJoin.get("item").get("itemId"), itemId));
                query.distinct(true);
            }

            if (deleted != null) {
                predicates.add(cb.equal(root.get("deleted"), deleted));
            }

            if (createdBy != null && !createdBy.trim().isEmpty()) {
                Join<PurchaseInvoice, UserAccount> userJoin = root.join("createdBy", JoinType.INNER);
                predicates.add(cb.like(
                        cb.lower(userJoin.get("username")),
                        "%" + LikeEscapeUtil.escape(createdBy.trim().toLowerCase()) + "%",
                        LikeEscapeUtil.ESCAPE_CHAR
                ));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }
}
package com.general.surgerycenter.item.specification;

import com.general.surgerycenter.config.LikeEscapeUtil;
import com.general.surgerycenter.item.entity.ExportInvoice;
import com.general.surgerycenter.item.entity.InvoiceType;
import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.jpa.domain.Specification;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

public class ExportInvoiceSpecification {

    public static Specification<ExportInvoice> filterExportInvoices(
            Integer invoiceId,
            Integer surgeryId,
            String patientFullName,
            String doctorFullName,
            String surgeryType,
            String roomNumber,
            LocalDate surgeryDateFrom,
            LocalDate surgeryDateTo,
            LocalDate exportDateFrom,
            LocalDate exportDateTo,
            Boolean showDeleted
    ) {
        return (root, query, criteriaBuilder) -> {
            List<Predicate> predicates = new ArrayList<>();

            predicates.add(criteriaBuilder.equal(root.get("invoiceType"), InvoiceType.SURGERY));

            if (showDeleted == null || !showDeleted) {
                predicates.add(criteriaBuilder.isFalse(root.get("deleted")));
            }

            if (invoiceId != null) {
                predicates.add(criteriaBuilder.equal(root.get("invoiceId"), invoiceId));
            }

            Join<Object, Object> surgeryJoin = root.join("surgery");

            if (surgeryId != null) {
                predicates.add(criteriaBuilder.equal(surgeryJoin.get("surgeryId"), surgeryId));
            }

            if (patientFullName != null && !patientFullName.trim().isEmpty()) {
                Join<Object, Object> patientJoin = surgeryJoin.join("patient");
                predicates.add(criteriaBuilder.like(
                        criteriaBuilder.lower(patientJoin.get("patientFullName")),
                        "%" + LikeEscapeUtil.escape(patientFullName.trim().toLowerCase()) + "%",
                        LikeEscapeUtil.ESCAPE_CHAR
                ));
            }

            if (doctorFullName != null && !doctorFullName.trim().isEmpty()) {
                Join<Object, Object> doctorJoin = surgeryJoin.join("doctor");
                predicates.add(criteriaBuilder.like(
                        criteriaBuilder.lower(doctorJoin.get("doctorFullName")),
                        "%" + LikeEscapeUtil.escape(doctorFullName.trim().toLowerCase()) + "%",
                        LikeEscapeUtil.ESCAPE_CHAR
                ));
            }

            if (surgeryType != null && !surgeryType.trim().isEmpty()) {
                Join<Object, Object> typeJoin = surgeryJoin.join("surgeryType");
                predicates.add(criteriaBuilder.like(
                        criteriaBuilder.lower(typeJoin.get("surgeryTypeName")),
                        "%" + LikeEscapeUtil.escape(surgeryType.trim().toLowerCase()) + "%",
                        LikeEscapeUtil.ESCAPE_CHAR
                ));
            }

            if (roomNumber != null && !roomNumber.trim().isEmpty()) {
                Join<Object, Object> roomJoin = surgeryJoin.join("operationRoom");
                predicates.add(criteriaBuilder.like(
                        criteriaBuilder.lower(roomJoin.get("roomNumber")),
                        "%" + LikeEscapeUtil.escape(roomNumber.trim().toLowerCase()) + "%",
                        LikeEscapeUtil.ESCAPE_CHAR
                ));
            }

            if (surgeryDateFrom != null) {
                predicates.add(criteriaBuilder.greaterThanOrEqualTo(surgeryJoin.get("surgeryDate"), surgeryDateFrom));
            }
            if (surgeryDateTo != null) {
                predicates.add(criteriaBuilder.lessThanOrEqualTo(surgeryJoin.get("surgeryDate"), surgeryDateTo));
            }

            if (exportDateFrom != null) {
                predicates.add(criteriaBuilder.greaterThanOrEqualTo(root.get("exportDate"), exportDateFrom));
            }
            if (exportDateTo != null) {
                predicates.add(criteriaBuilder.lessThanOrEqualTo(root.get("exportDate"), exportDateTo));
            }

            return criteriaBuilder.and(predicates.toArray(new Predicate[0]));
        };
    }
}
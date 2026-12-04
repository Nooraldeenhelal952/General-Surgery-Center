package com.general.surgerycenter.surgery.specification;

import com.general.surgerycenter.surgery.entity.*;
import org.springframework.data.jpa.domain.Specification;
import jakarta.persistence.criteria.Predicate;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

public class SurgerySpecification {

    public static Specification<Surgery> filterSurgeries(
            Integer surgeryId,
            String patientName,
            String doctorName,
            Integer surgeryTypeId,
            Integer operationRoomId,
            LocalDate surgeryDateFrom,
            LocalDate surgeryDateTo,
            SurgeryStatus status,
            SurgeryPhase phase,
            Boolean showDeleted   // ✨ جديد
    ) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            // ✨ فلتر deleted — default: نخفي المحذوفات
            if (showDeleted == null || !showDeleted) {
                predicates.add(cb.isFalse(root.get("deleted")));
            }

            if (surgeryId != null) {
                predicates.add(cb.equal(root.get("surgeryId"), surgeryId));
            }
            if (patientName != null && !patientName.isEmpty()) {
                predicates.add(cb.like(cb.lower(root.get("patient").get("patientFullName")), "%" + patientName.toLowerCase() + "%"));
            }
            if (doctorName != null && !doctorName.isEmpty()) {
                predicates.add(cb.like(cb.lower(root.get("doctor").get("doctorFullName")), "%" + doctorName.toLowerCase() + "%"));
            }
            if (surgeryTypeId != null) {
                predicates.add(cb.equal(root.get("surgeryType").get("surgeryTypeId"), surgeryTypeId));
            }
            if (operationRoomId != null) {
                predicates.add(cb.equal(root.get("operationRoom").get("roomId"), operationRoomId));
            }
            if (surgeryDateFrom != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("surgeryDate"), surgeryDateFrom));
            }
            if (surgeryDateTo != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("surgeryDate"), surgeryDateTo));
            }
            if (status != null) {
                predicates.add(cb.equal(root.get("surgeryStatus"), status));
            }
            if (phase != null) {
                predicates.add(cb.equal(root.get("phase"), phase));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }
}
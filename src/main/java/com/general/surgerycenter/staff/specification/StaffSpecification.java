package com.general.surgerycenter.staff.specification;

import com.general.surgerycenter.staff.entity.Staff;
import com.general.surgerycenter.staff.entity.StaffSalary;
import com.general.surgerycenter.staff.entity.StaffType;
import com.general.surgerycenter.staff.entity.Qualification;
import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.jpa.domain.Specification;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

public class StaffSpecification {

    public static Specification<Staff> filterStaffs(
            Integer id,
            String name,
            String phone,
            String nationalId,
            LocalDate dateOfBirth,
            StaffType staffType,
            BigDecimal minMorningSalary,
            BigDecimal minMidSalary,
            BigDecimal minNightSalary,
            Boolean isActive,

            // ═══════════════════════════════════════════════════════════
            //  ✨ حقول البحث الجديدة
            // ═══════════════════════════════════════════════════════════
            Qualification qualification,
            String syndicateNumber,
            LocalDate hireDateFrom,
            LocalDate hireDateTo,
            String emergencyContactName,
            String emergencyContactPhone,
            LocalDate licenseExpiryFrom,
            LocalDate licenseExpiryTo,
            Integer fromAge,
            Integer toAge
    ) {
        return (root, query, criteriaBuilder) -> {

            List<Predicate> predicates = new ArrayList<>();

            // ═══════════════════════════════════════════════════════════
            //  الحقول الأساسية
            // ═══════════════════════════════════════════════════════════

            if (isActive != null) {
                predicates.add(criteriaBuilder.equal(root.get("isActive"), isActive));
            }
            if (id != null) {
                predicates.add(criteriaBuilder.equal(root.get("staffId"), id));
            }
            if (name != null && !name.isEmpty()) {
                predicates.add(criteriaBuilder.like(
                        criteriaBuilder.lower(root.get("staffFullName")),
                        "%" + name.toLowerCase() + "%"
                ));
            }
            if (phone != null && !phone.isEmpty()) {
                predicates.add(criteriaBuilder.like(root.get("staffPhone"), "%" + phone + "%"));
            }
            if (nationalId != null && !nationalId.isEmpty()) {
                predicates.add(criteriaBuilder.equal(root.get("staffNationalID"), nationalId));
            }
            if (dateOfBirth != null) {
                predicates.add(criteriaBuilder.equal(root.get("staffDateOfBirth"), dateOfBirth));
            }
            if (staffType != null) {
                predicates.add(criteriaBuilder.equal(root.get("staffType"), staffType));
            }

            // ═══════════════════════════════════════════════════════════
            //  ✨ الفلاتر الجديدة
            // ═══════════════════════════════════════════════════════════

            if (qualification != null) {
                predicates.add(criteriaBuilder.equal(root.get("qualification"), qualification));
            }

            if (syndicateNumber != null && !syndicateNumber.isEmpty()) {
                predicates.add(criteriaBuilder.like(
                        criteriaBuilder.lower(root.get("syndicateNumber")),
                        "%" + syndicateNumber.toLowerCase() + "%"
                ));
            }

            if (emergencyContactName != null && !emergencyContactName.isEmpty()) {
                predicates.add(criteriaBuilder.like(
                        criteriaBuilder.lower(root.get("emergencyContactName")),
                        "%" + emergencyContactName.toLowerCase() + "%"
                ));
            }

            if (emergencyContactPhone != null && !emergencyContactPhone.isEmpty()) {
                predicates.add(criteriaBuilder.like(
                        root.get("emergencyContactPhone"),
                        "%" + emergencyContactPhone + "%"
                ));
            }

            if (hireDateFrom != null) {
                predicates.add(criteriaBuilder.greaterThanOrEqualTo(
                        root.get("hireDate"), hireDateFrom
                ));
            }
            if (hireDateTo != null) {
                predicates.add(criteriaBuilder.lessThanOrEqualTo(
                        root.get("hireDate"), hireDateTo
                ));
            }

            if (licenseExpiryFrom != null) {
                predicates.add(criteriaBuilder.greaterThanOrEqualTo(
                        root.get("licenseExpiryDate"), licenseExpiryFrom
                ));
            }
            if (licenseExpiryTo != null) {
                predicates.add(criteriaBuilder.lessThanOrEqualTo(
                        root.get("licenseExpiryDate"), licenseExpiryTo
                ));
            }

            // ═══════════════════════════════════════════════════════════
            //  ✅ فلتر العمر (تم إصلاحه)
            //
            //  المنطق:
            //  - fromAge=30 → العمر >= 30 → تاريخ الميلاد <= (today − 30y)
            //  - toAge=50   → العمر <= 50 → تاريخ الميلاد >= (today − 50y)
            // ═══════════════════════════════════════════════════════════
            if (fromAge != null || toAge != null) {
                LocalDate today = LocalDate.now();

                // fromAge: العمر لا يقل عن fromAge
                if (fromAge != null) {
                    LocalDate dobFrom = today.minusYears(fromAge);
                    predicates.add(criteriaBuilder.lessThanOrEqualTo(
                            root.get("staffDateOfBirth"), dobFrom
                    ));
                }

                // toAge: العمر لا يزيد عن toAge
                if (toAge != null) {
                    LocalDate dobTo = today.minusYears(toAge);
                    predicates.add(criteriaBuilder.greaterThanOrEqualTo(
                            root.get("staffDateOfBirth"), dobTo
                    ));
                }
            }

            // ═══════════════════════════════════════════════════════════
            //  فلتر الرواتب
            // ═══════════════════════════════════════════════════════════

            boolean hasSalaryFilter =
                    (minMorningSalary != null || minMidSalary != null || minNightSalary != null);

            if (hasSalaryFilter) {
                Join<Staff, StaffSalary> salaryJoin = root.join("salaries", JoinType.LEFT);
                salaryJoin.on(criteriaBuilder.isTrue(salaryJoin.get("isCurrent")));

                if (minMorningSalary != null) {
                    predicates.add(criteriaBuilder.greaterThanOrEqualTo(
                            salaryJoin.get("shiftMorningSalary"), minMorningSalary));
                }
                if (minMidSalary != null) {
                    predicates.add(criteriaBuilder.greaterThanOrEqualTo(
                            salaryJoin.get("shiftMidSalary"), minMidSalary));
                }
                if (minNightSalary != null) {
                    predicates.add(criteriaBuilder.greaterThanOrEqualTo(
                            salaryJoin.get("shiftNightSalary"), minNightSalary));
                }
            }

            return criteriaBuilder.and(predicates.toArray(new Predicate[0]));
        };
    }
}
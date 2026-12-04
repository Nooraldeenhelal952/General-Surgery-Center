package com.general.surgerycenter.doctor.specification;

import com.general.surgerycenter.doctor.entity.Doctor;
import com.general.surgerycenter.doctor.entity.DoctorWorkStatus;
import org.springframework.data.jpa.domain.Specification;
import jakarta.persistence.criteria.Predicate;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

public class DoctorSpecification {

    public static Specification<Doctor> filterDoctors(
            Integer id,
            String name,
            String phone,
            String nationalId,
            LocalDate dateOfBirth,
            String specialization,
            DoctorWorkStatus workStatus) {

        return (root, query, criteriaBuilder) -> {
            List<Predicate> predicates = new ArrayList<>();

            // شرط جلب الأطباء المفعلين فقط افتراضياً
            predicates.add(criteriaBuilder.isTrue(root.get("isActive")));

            if (id != null) {
                predicates.add(criteriaBuilder.equal(root.get("doctorId"), id));
            }

            if (name != null && !name.isEmpty()) {
                predicates.add(criteriaBuilder.like(criteriaBuilder.lower(root.get("doctorFullName")), "%" + name.toLowerCase() + "%"));
            }

            if (phone != null && !phone.isEmpty()) {
                predicates.add(criteriaBuilder.like(root.get("doctorPhone"), "%" + phone + "%"));
            }

            if (nationalId != null && !nationalId.isEmpty()) {
                predicates.add(criteriaBuilder.equal(root.get("doctorNationalID"), nationalId));
            }

            if (dateOfBirth != null) {
                predicates.add(criteriaBuilder.equal(root.get("doctorDateOfBirth"), dateOfBirth));
            }

            // التعامل مع التخصص بما أنه علاقة (Join) مع جدول آخر
            if (specialization != null && !specialization.isEmpty()) {
                predicates.add(criteriaBuilder.like(
                        criteriaBuilder.lower(root.get("specialization").get("name")),
                        "%" + specialization.toLowerCase() + "%"
                ));
            }

            if (workStatus != null) {
                predicates.add(criteriaBuilder.equal(root.get("workStatus"), workStatus));
            }

            return criteriaBuilder.and(predicates.toArray(new Predicate[0]));
        };
    }
}
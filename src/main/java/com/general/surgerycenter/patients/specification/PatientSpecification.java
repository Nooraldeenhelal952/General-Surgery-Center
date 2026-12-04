package com.general.surgerycenter.patients.specification;

import com.general.surgerycenter.patients.entity.BloodType;
import com.general.surgerycenter.patients.entity.Gender;
import com.general.surgerycenter.patients.entity.MaritalStatus;
import com.general.surgerycenter.patients.entity.Patient;
import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.jpa.domain.Specification;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

public class PatientSpecification {

    public static Specification<Patient> filterPatients(
            Integer id,
            String name,
            String phone,
            String nationalId,
            LocalDate dateOfBirth,
            Gender gender,
            Boolean isActive,
            BloodType bloodType,
            MaritalStatus maritalStatus,
            String occupation,
            String guardianName,
            String guardianPhone,
            String allergy,
            String chronicDisease,
            Integer fromAge,
            Integer toAge,
            // 🆕
            String query
    ) {
        return (root, cq, cb) -> {

            if (cq != null) {
                cq.distinct(true);
            }

            List<Predicate> predicates = new ArrayList<>();

            // ═══════════════════════════════════════════════════════════
            // 🆕 البحث الموحّد — OR بين (الاسم / الهاتف / الرقم القومي)
            // ═══════════════════════════════════════════════════════════
            if (query != null && !query.trim().isEmpty()) {
                String q = query.trim();
                String like = "%" + q.toLowerCase() + "%";
                String rawLike = "%" + q + "%";

                Predicate namePred = cb.like(
                        cb.lower(root.get("patientFullName")), like);
                Predicate phonePred = cb.like(
                        root.get("patientPhone"), rawLike);
                Predicate nidPred = cb.like(
                        root.get("patientNationalID"), rawLike);

                predicates.add(cb.or(namePred, phonePred, nidPred));
            }

            // ═══════════════════════════════════════════════════════════
            //  الحقول الأساسية
            // ═══════════════════════════════════════════════════════════

            if (id != null) {
                predicates.add(cb.equal(root.get("patientID"), id));
            }
            if (name != null && !name.isEmpty()) {
                predicates.add(cb.like(
                        cb.lower(root.get("patientFullName")),
                        "%" + name.toLowerCase() + "%"));
            }
            if (phone != null && !phone.isEmpty()) {
                predicates.add(cb.like(root.get("patientPhone"), "%" + phone + "%"));
            }
            if (nationalId != null && !nationalId.isEmpty()) {
                predicates.add(cb.equal(root.get("patientNationalID"), nationalId));
            }
            if (dateOfBirth != null) {
                predicates.add(cb.equal(root.get("patientDateOfBirth"), dateOfBirth));
            }
            if (gender != null) {
                predicates.add(cb.equal(root.get("patientGender"), gender));
            }
            if (isActive != null) {
                predicates.add(cb.equal(root.get("isActive"), isActive));
            }

            // ═══════════════════════════════════════════════════════════
            //  الفلاتر الإضافية
            // ═══════════════════════════════════════════════════════════

            if (bloodType != null) {
                predicates.add(cb.equal(root.get("bloodType"), bloodType));
            }
            if (maritalStatus != null) {
                predicates.add(cb.equal(root.get("maritalStatus"), maritalStatus));
            }
            if (occupation != null && !occupation.isEmpty()) {
                predicates.add(cb.like(
                        cb.lower(root.get("occupation")),
                        "%" + occupation.toLowerCase() + "%"));
            }
            if (guardianName != null && !guardianName.isEmpty()) {
                predicates.add(cb.like(
                        cb.lower(root.get("guardianName")),
                        "%" + guardianName.toLowerCase() + "%"));
            }
            if (guardianPhone != null && !guardianPhone.isEmpty()) {
                predicates.add(cb.like(root.get("guardianPhone"), "%" + guardianPhone + "%"));
            }
            if (allergy != null && !allergy.isEmpty()) {
                Join<Patient, String> allergyJoin = root.join("allergies", JoinType.INNER);
                predicates.add(cb.like(
                        cb.lower(allergyJoin),
                        "%" + allergy.toLowerCase() + "%"));
            }
            if (chronicDisease != null && !chronicDisease.isEmpty()) {
                Join<Patient, String> diseaseJoin = root.join("chronicDiseases", JoinType.INNER);
                predicates.add(cb.like(
                        cb.lower(diseaseJoin),
                        "%" + chronicDisease.toLowerCase() + "%"));
            }

            // فلتر العمر
            if (fromAge != null || toAge != null) {
                LocalDate today = LocalDate.now();
                if (fromAge != null) {
                    LocalDate dobFrom = today.minusYears(fromAge);
                    predicates.add(cb.lessThanOrEqualTo(
                            root.get("patientDateOfBirth"), dobFrom));
                }
                if (toAge != null) {
                    LocalDate dobTo = today.minusYears(toAge);
                    predicates.add(cb.greaterThanOrEqualTo(
                            root.get("patientDateOfBirth"), dobTo));
                }
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }
}
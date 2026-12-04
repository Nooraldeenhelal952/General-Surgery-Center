package com.general.surgerycenter.patients.repository;

import com.general.surgerycenter.patients.dto.PatientPickerDTO;
import com.general.surgerycenter.patients.dto.PatientSummaryDTO;
import com.general.surgerycenter.patients.entity.Patient;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.lang.Nullable;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface PatientRepository extends JpaRepository<Patient, Integer>,
        JpaSpecificationExecutor<Patient> {

    boolean existsByPatientNationalID(String nationalId);
    boolean existsByPatientPhone(String phone);

    Optional<Patient> findByPatientNationalID(String nationalId);
    Optional<Patient> findByPatientPhone(String phone);

    @EntityGraph(attributePaths = {"emergencyContacts", "allergies", "chronicDiseases"})
    @Query("SELECT p FROM Patient p WHERE p.patientID = :id")
    Optional<Patient> findByIdWithDetails(@Param("id") Integer id);

    @EntityGraph(attributePaths = {"emergencyContacts", "allergies", "chronicDiseases"})
    @Query("SELECT p FROM Patient p WHERE p.patientNationalID = :nationalId")
    Optional<Patient> findByNationalIdWithDetails(@Param("nationalId") String nationalId);

    @EntityGraph(attributePaths = {"emergencyContacts", "allergies", "chronicDiseases"})
    @Query("SELECT p FROM Patient p WHERE p.patientPhone = :phone")
    Optional<Patient> findByPhoneWithDetails(@Param("phone") String phone);

    @Query("""
        SELECT new com.general.surgerycenter.patients.dto.PatientSummaryDTO(
            p.patientID,
            p.patientFullName,
            p.patientPhone,
            p.patientNationalID,
            p.patientDateOfBirth,
            p.patientGender,
            p.bloodType,
            p.occupation,
            p.isActive,
            SIZE(p.allergies),
            SIZE(p.chronicDiseases),
            SIZE(p.emergencyContacts)
        )
        FROM Patient p
        ORDER BY p.patientID DESC
    """)
    Page<PatientSummaryDTO> findAllSummaries(Pageable pageable);

    @Override
    @EntityGraph(attributePaths = {"emergencyContacts", "allergies", "chronicDiseases"})
    Page<Patient> findAll(@Nullable org.springframework.data.jpa.domain.Specification<Patient> spec,
                          Pageable pageable);

    // ✨ إصلاح P3: نفلتر isActive = true فقط
    @Query("""
        SELECT new com.general.surgerycenter.patients.dto.PatientPickerDTO(
            p.patientID, p.patientFullName, p.patientPhone, p.patientNationalID
        )
        FROM Patient p
        WHERE (
            LOWER(p.patientFullName) LIKE LOWER(CONCAT('%', :query, '%'))
            OR p.patientPhone LIKE CONCAT('%', :query, '%')
            OR p.patientNationalID LIKE CONCAT('%', :query, '%')
        )
        AND p.isActive = true
        ORDER BY p.patientFullName ASC
    """)
    List<PatientPickerDTO> searchPickerLite(
            @Param("query") String query,
            Pageable pageable);
}
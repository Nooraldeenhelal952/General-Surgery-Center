package com.general.surgerycenter.patients.service;

import com.general.surgerycenter.patients.dto.*;
import com.general.surgerycenter.patients.entity.BloodType;
import com.general.surgerycenter.patients.entity.Gender;
import com.general.surgerycenter.patients.entity.MaritalStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.time.LocalDate;
import java.util.List;

public interface PatientService {

    PatientResponseDTO createPatient(PatientRequestDTO dto);
    PatientResponseDTO updatePatient(Integer id, PatientRequestDTO dto);
    void softDeletePatient(Integer id);
    void hardDeletePatient(Integer id);
    PatientResponseDTO togglePatientStatus(Integer id);

    PatientResponseDTO getPatientById(Integer id);
    PatientResponseDTO getPatientByNationalId(String nationalId);
    PatientResponseDTO getPatientByPhone(String phone);

    // ✅ القديم (backward compat)
    List<PatientResponseDTO> getAllPatients();

    // ═══════════════════════════════════════════════════════════
    //  ✅ جديد: Paginated (للقوائم الكبيرة)
    // ═══════════════════════════════════════════════════════════
    Page<PatientSummaryDTO> getAllPatientsPaged(Pageable pageable);

    // ✅ القديم (backward compat) — بلا pagination
    List<PatientResponseDTO> searchPatients(
            Integer id, String name, String phone, String nationalId,
            LocalDate dateOfBirth, Gender gender, Boolean isActive,
            BloodType bloodType, MaritalStatus maritalStatus, String occupation,
            String guardianName, String guardianPhone,
            String allergy, String chronicDisease,
            Integer fromAge, Integer toAge,
            String query, Integer limit);

    // ═══════════════════════════════════════════════════════════
    //  ✅ جديد: Search paginated
    // ═══════════════════════════════════════════════════════════
    Page<PatientResponseDTO> searchPatientsPaged(
            Integer id, String name, String phone, String nationalId,
            LocalDate dateOfBirth, Gender gender, Boolean isActive,
            BloodType bloodType, MaritalStatus maritalStatus, String occupation,
            String guardianName, String guardianPhone,
            String allergy, String chronicDisease,
            Integer fromAge, Integer toAge,
            String query, Pageable pageable);

    List<PatientPickerDTO> searchPatientsLite(String query, Integer limit);
}
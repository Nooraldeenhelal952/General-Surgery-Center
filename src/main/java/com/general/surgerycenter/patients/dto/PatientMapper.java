package com.general.surgerycenter.patients.dto;

import com.general.surgerycenter.patients.entity.Patient;
import com.general.surgerycenter.patients.entity.PatientEmergencyContact;
import org.springframework.beans.BeanUtils;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.Period;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.stream.Collectors;

@Component
public class PatientMapper {

    // 1. DTO → Entity
    public Patient toEntity(PatientRequestDTO dto) {
        if (dto == null) return null;

        Patient patient = new Patient();
        BeanUtils.copyProperties(dto, patient,
                "allergies", "chronicDiseases", "emergencyContacts");

        patient.setAllergies(dto.getAllergies() != null
                ? new LinkedHashSet<>(dto.getAllergies())
                : new LinkedHashSet<>());

        patient.setChronicDiseases(dto.getChronicDiseases() != null
                ? new LinkedHashSet<>(dto.getChronicDiseases())
                : new LinkedHashSet<>());

        if (dto.getEmergencyContacts() != null) {
            dto.getEmergencyContacts().forEach(c -> {
                PatientEmergencyContact contact = PatientEmergencyContact.builder()
                        .fullName(c.getFullName())
                        .phone(c.getPhone())
                        .address(c.getAddress())
                        .patient(patient)
                        .build();
                patient.getEmergencyContacts().add(contact);
            });
        }

        return patient;
    }

    // ═══════════════════════════════════════════════════════════
    //  ✅ FIX: Entity → Response DTO (مع materialize للـ collections)
    // ═══════════════════════════════════════════════════════════
    public PatientResponseDTO toResponseDTO(Patient entity) {
        if (entity == null) return null;

        PatientResponseDTO dto = new PatientResponseDTO();

        // ✅ استثني الـ collections من النسخ التلقائي
        BeanUtils.copyProperties(entity, dto,
                "allergies", "chronicDiseases", "emergencyContacts");

        // العمر
        if (entity.getPatientDateOfBirth() != null) {
            int age = Period.between(
                    entity.getPatientDateOfBirth(),
                    LocalDate.now()
            ).getYears();
            dto.setAge(age);
            dto.setIsMinor(age < 18);
        }

        // ═══════════════════════════════════════════════════════
        //  ✅ السر هنا: نجبر الـ lazy collections تتحمّل
        //     داخل الـ transaction (لسه مفتوحة)
        //     و ننسخ في LinkedHashSet عادي — مش PersistentSet
        // ═══════════════════════════════════════════════════════

        // allergies
        if (entity.getAllergies() != null) {
            dto.setAllergies(new LinkedHashSet<>(entity.getAllergies()));
        } else {
            dto.setAllergies(new LinkedHashSet<>());
        }

        // chronicDiseases
        if (entity.getChronicDiseases() != null) {
            dto.setChronicDiseases(new LinkedHashSet<>(entity.getChronicDiseases()));
        } else {
            dto.setChronicDiseases(new LinkedHashSet<>());
        }

        // emergencyContacts
        if (entity.getEmergencyContacts() != null) {
            dto.setEmergencyContacts(
                    entity.getEmergencyContacts().stream()
                            .map(c -> PatientEmergencyContactResponseDTO.builder()
                                    .contactId(c.getContactId())
                                    .fullName(c.getFullName())
                                    .phone(c.getPhone())
                                    .address(c.getAddress())
                                    .build())
                            .collect(Collectors.toList()));
        } else {
            dto.setEmergencyContacts(new ArrayList<>());
        }

        return dto;
    }

    // 3. تحديث Entity موجود
    public void updateEntityFromDTO(PatientRequestDTO dto, Patient existing) {
        if (dto == null || existing == null) return;

        if (dto.getPatientFullName() != null)
            existing.setPatientFullName(dto.getPatientFullName());
        if (dto.getPatientPhone() != null)
            existing.setPatientPhone(dto.getPatientPhone());
        if (dto.getPatientNationalID() != null)
            existing.setPatientNationalID(dto.getPatientNationalID());
        if (dto.getPatientAddress() != null)
            existing.setPatientAddress(dto.getPatientAddress());
        if (dto.getPatientDateOfBirth() != null)
            existing.setPatientDateOfBirth(dto.getPatientDateOfBirth());
        if (dto.getPatientGender() != null)
            existing.setPatientGender(dto.getPatientGender());
        if (dto.getIsActive() != null)
            existing.setIsActive(dto.getIsActive());
        if (dto.getBloodType() != null)
            existing.setBloodType(dto.getBloodType());
        if (dto.getMaritalStatus() != null)
            existing.setMaritalStatus(dto.getMaritalStatus());
        if (dto.getOccupation() != null)
            existing.setOccupation(dto.getOccupation());
        if (dto.getGuardianName() != null)
            existing.setGuardianName(dto.getGuardianName());
        if (dto.getGuardianPhone() != null)
            existing.setGuardianPhone(dto.getGuardianPhone());
        if (dto.getGuardianRelation() != null)
            existing.setGuardianRelation(dto.getGuardianRelation());
        if (dto.getNotes() != null)
            existing.setNotes(dto.getNotes());

        if (dto.getAllergies() != null) {
            existing.getAllergies().clear();
            existing.getAllergies().addAll(dto.getAllergies());
        }
        if (dto.getChronicDiseases() != null) {
            existing.getChronicDiseases().clear();
            existing.getChronicDiseases().addAll(dto.getChronicDiseases());
        }

        if (dto.getEmergencyContacts() != null) {
            existing.getEmergencyContacts().clear();
            dto.getEmergencyContacts().forEach(c -> {
                PatientEmergencyContact contact = PatientEmergencyContact.builder()
                        .fullName(c.getFullName())
                        .phone(c.getPhone())
                        .address(c.getAddress())
                        .patient(existing)
                        .build();
                existing.getEmergencyContacts().add(contact);
            });
        }
    }
}
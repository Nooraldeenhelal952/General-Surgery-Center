package com.general.surgerycenter.patients.service;

import com.general.surgerycenter.patients.dto.*;
import com.general.surgerycenter.patients.entity.BloodType;
import com.general.surgerycenter.patients.entity.Gender;
import com.general.surgerycenter.patients.entity.MaritalStatus;
import com.general.surgerycenter.patients.entity.Patient;
import com.general.surgerycenter.patients.exception.PatientDuplicateNationalIdException;
import com.general.surgerycenter.patients.exception.PatientDuplicatePhoneException;
import com.general.surgerycenter.patients.exception.PatientInUseException;
import com.general.surgerycenter.patients.exception.PatientNotFoundException;
import com.general.surgerycenter.patients.repository.PatientRepository;
import com.general.surgerycenter.patients.specification.PatientSpecification;
import com.general.surgerycenter.surgery.repository.SurgeryRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class PatientServiceImpl implements PatientService {

    private final PatientRepository patientRepository;
    private final PatientMapper patientMapper;
    private final SurgeryRepository surgeryRepository;

    @Autowired
    public PatientServiceImpl(PatientRepository patientRepository,
                              PatientMapper patientMapper,
                              SurgeryRepository surgeryRepository) {
        this.patientRepository = patientRepository;
        this.patientMapper = patientMapper;
        this.surgeryRepository = surgeryRepository;
    }

    // ✨ إصلاح P2: catch DataIntegrityViolationException للـ race condition
    @Override
    @Transactional
    public PatientResponseDTO createPatient(PatientRequestDTO dto) {
        if (patientRepository.existsByPatientNationalID(dto.getPatientNationalID())) {
            throw new PatientDuplicateNationalIdException("الرقم القومي مسجل مسبقاً");
        }
        if (patientRepository.existsByPatientPhone(dto.getPatientPhone())) {
            throw new PatientDuplicatePhoneException("رقم الهاتف مسجل مسبقاً");
        }

        Patient patient = patientMapper.toEntity(dto);

        // ✨ إصلاح P14: default isActive لو null
        if (patient.getIsActive() == null) {
            patient.setIsActive(true);
        }

        try {
            Patient saved = patientRepository.save(patient);
            return patientMapper.toResponseDTO(saved);
        } catch (DataIntegrityViolationException e) {
            handleDataIntegrityViolation(e);
            throw new IllegalStateException("فشل غير متوقع في الحفظ");
        }
    }

    // ✨ إصلاح P2: catch في update أيضاً
    @Override
    @Transactional
    public PatientResponseDTO updatePatient(Integer id, PatientRequestDTO dto) {
        Patient existing = patientRepository.findByIdWithDetails(id)
                .orElseThrow(() -> new PatientNotFoundException("المريض غير موجود"));

        if (dto.getPatientNationalID() != null &&
                !existing.getPatientNationalID().equals(dto.getPatientNationalID())) {
            if (patientRepository.existsByPatientNationalID(dto.getPatientNationalID())) {
                throw new PatientDuplicateNationalIdException("الرقم القومي مسجل مسبقاً");
            }
        }
        if (dto.getPatientPhone() != null &&
                !existing.getPatientPhone().equals(dto.getPatientPhone())) {
            if (patientRepository.existsByPatientPhone(dto.getPatientPhone())) {
                throw new PatientDuplicatePhoneException("رقم الهاتف مسجل مسبقاً");
            }
        }

        patientMapper.updateEntityFromDTO(dto, existing);

        try {
            Patient updated = patientRepository.save(existing);
            return patientMapper.toResponseDTO(updated);
        } catch (DataIntegrityViolationException e) {
            handleDataIntegrityViolation(e);
            throw new IllegalStateException("فشل غير متوقع في الحفظ");
        }
    }

    private void handleDataIntegrityViolation(DataIntegrityViolationException e) {
        String msg = e.getMostSpecificCause().getMessage();
        if (msg == null) msg = "";

        String lowerMsg = msg.toLowerCase();
        if (lowerMsg.contains("patient_phone") || lowerMsg.contains("patient_phone")) {
            throw new PatientDuplicatePhoneException("رقم الهاتف مسجل مسبقاً");
        }
        if (lowerMsg.contains("national") || lowerMsg.contains("patient_national_id")) {
            throw new PatientDuplicateNationalIdException("الرقم القومي مسجل مسبقاً");
        }
        throw new IllegalStateException("فشل الحفظ — بيانات مكررة أو مشكلة في الاتصال");
    }

    @Override
    @Transactional
    public void softDeletePatient(Integer id) {
        Patient patient = patientRepository.findById(id)
                .orElseThrow(() -> new PatientNotFoundException("المريض غير موجود"));
        patient.setIsActive(false);
        patientRepository.save(patient);
    }

    @Override
    @Transactional
    public PatientResponseDTO togglePatientStatus(Integer id) {
        Patient patient = patientRepository.findById(id)
                .orElseThrow(() -> new PatientNotFoundException("المريض غير موجود"));
        patient.setIsActive(!Boolean.TRUE.equals(patient.getIsActive()));
        Patient updated = patientRepository.save(patient);
        return patientMapper.toResponseDTO(updated);
    }

    @Override
    @Transactional
    public void hardDeletePatient(Integer id) {
        Patient patient = patientRepository.findById(id)
                .orElseThrow(() -> new PatientNotFoundException("المريض غير موجود"));

        long surgeriesCount = surgeryRepository.countByPatient_PatientID(id);
        if (surgeriesCount > 0) {
            // ✨ إصلاح P8: رسالة أوضح
            throw new PatientInUseException(
                    "لا يمكن حذف المريض \"" + patient.getPatientFullName() + "\" " +
                            "لوجود " + surgeriesCount + " عملية جراحية مرتبطة به " +
                            "(بما فيها العمليات المحذوفة). " +
                            "يجب حذف جميع العمليات نهائيًا أولاً من صفحة العمليات."
            );
        }

        try {
            patientRepository.delete(patient);
            patientRepository.flush();
        } catch (DataIntegrityViolationException e) {
            throw new PatientInUseException(
                    "لا يمكن حذف المريض \"" + patient.getPatientFullName() + "\" " +
                            "لوجود بيانات أخرى مرتبطة به في النظام."
            );
        }
    }

    @Override
    @Transactional(readOnly = true)
    public PatientResponseDTO getPatientById(Integer id) {
        Patient patient = patientRepository.findByIdWithDetails(id)
                .orElseThrow(() -> new PatientNotFoundException("المريض غير موجود"));
        return patientMapper.toResponseDTO(patient);
    }

    @Override
    @Transactional(readOnly = true)
    public PatientResponseDTO getPatientByNationalId(String nationalId) {
        Patient patient = patientRepository.findByNationalIdWithDetails(nationalId)
                .orElseThrow(() -> new PatientNotFoundException("المريض غير موجود"));
        return patientMapper.toResponseDTO(patient);
    }

    @Override
    @Transactional(readOnly = true)
    public PatientResponseDTO getPatientByPhone(String phone) {
        Patient patient = patientRepository.findByPhoneWithDetails(phone)
                .orElseThrow(() -> new PatientNotFoundException("المريض غير موجود"));
        return patientMapper.toResponseDTO(patient);
    }

    // ✨ إصلاح P1: نستخدم paged داخلياً مع حد أقصى 500 — لتجنب N+1 الكارثي
    @Override
    @Transactional(readOnly = true)
    public List<PatientResponseDTO> getAllPatients() {
        // بدل ما نجيب كل المرضى (ممكن آلاف)، نجيب أول 500 بس
        // الـ endpoint ده قديم — للتقسيم استخدم /all/paged
        return patientRepository.findAll(PageRequest.of(0, 500))
                .getContent()
                .stream()
                .map(patientMapper::toResponseDTO)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public Page<PatientSummaryDTO> getAllPatientsPaged(Pageable pageable) {
        return patientRepository.findAllSummaries(pageable);
    }

    @Override
    @Transactional(readOnly = true)
    public List<PatientResponseDTO> searchPatients(
            Integer id, String name, String phone, String nationalId,
            LocalDate dateOfBirth, Gender gender, Boolean isActive,
            BloodType bloodType, MaritalStatus maritalStatus, String occupation,
            String guardianName, String guardianPhone,
            String allergy, String chronicDisease,
            Integer fromAge, Integer toAge,
            String query, Integer limit) {

        Specification<Patient> spec = PatientSpecification.filterPatients(
                id, name, phone, nationalId, dateOfBirth, gender, isActive,
                bloodType, maritalStatus, occupation,
                guardianName, guardianPhone,
                allergy, chronicDisease,
                fromAge, toAge, query);

        int safeLimit = (limit == null || limit <= 0) ? 30 : Math.min(limit, 200);

        return patientRepository.findAll(spec, PageRequest.of(0, safeLimit))
                .getContent()
                .stream()
                .map(patientMapper::toResponseDTO)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public Page<PatientResponseDTO> searchPatientsPaged(
            Integer id, String name, String phone, String nationalId,
            LocalDate dateOfBirth, Gender gender, Boolean isActive,
            BloodType bloodType, MaritalStatus maritalStatus, String occupation,
            String guardianName, String guardianPhone,
            String allergy, String chronicDisease,
            Integer fromAge, Integer toAge,
            String query, Pageable pageable) {

        Specification<Patient> spec = PatientSpecification.filterPatients(
                id, name, phone, nationalId, dateOfBirth, gender, isActive,
                bloodType, maritalStatus, occupation,
                guardianName, guardianPhone,
                allergy, chronicDisease,
                fromAge, toAge, query);

        return patientRepository.findAll(spec, pageable)
                .map(patientMapper::toResponseDTO);
    }

    @Override
    @Transactional(readOnly = true)
    public List<PatientPickerDTO> searchPatientsLite(String query, Integer limit) {
        if (query == null || query.trim().isEmpty()) {
            return List.of();
        }
        int safeLimit = (limit == null || limit <= 0) ? 30 : Math.min(limit, 100);
        return patientRepository.searchPickerLite(
                query.trim(),
                PageRequest.of(0, safeLimit));
    }
}
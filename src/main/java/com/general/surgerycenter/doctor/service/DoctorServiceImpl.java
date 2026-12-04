package com.general.surgerycenter.doctor.service;

import com.general.surgerycenter.doctor.entity.Doctor;
import com.general.surgerycenter.doctor.entity.DoctorRole;
import com.general.surgerycenter.doctor.entity.DoctorWorkStatus;
import com.general.surgerycenter.doctor.entity.Specialization;
import com.general.surgerycenter.doctor.exception.DoctorDuplicateNationalIdException;
import com.general.surgerycenter.doctor.exception.DoctorNonExistException;
import com.general.surgerycenter.doctor.exception.InvalidNationalIdException;
import com.general.surgerycenter.doctor.exception.InvalidPhoneNumberException;
import com.general.surgerycenter.doctor.repository.DoctorRepository;
import com.general.surgerycenter.doctor.repository.SpecializationRepository;
import com.general.surgerycenter.doctor.specification.DoctorSpecification;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;

@Service
public class DoctorServiceImpl implements DoctorService {

    private static final Logger logger = LoggerFactory.getLogger(DoctorServiceImpl.class);
    private static final String ANESTHESIA_SPECIALIZATION_NAME = "تخدير";

    private final DoctorRepository doctorRepository;
    private final SpecializationRepository specializationRepository;

    @Autowired
    public DoctorServiceImpl(DoctorRepository doctorRepository,
                             SpecializationRepository specializationRepository) {
        this.doctorRepository = doctorRepository;
        this.specializationRepository = specializationRepository;
    }

    private boolean isValidPhone(String phone) {
        return phone != null && phone.matches("^01[0-9]{9}$");
    }

    private boolean isValidNationalId(String nationalId) {
        return nationalId != null && nationalId.matches("^[0-9]{14}$");
    }

    private Specialization getOrCreateAnesthesiaSpecialization() {
        return specializationRepository.findByName(ANESTHESIA_SPECIALIZATION_NAME)
                .orElseGet(() -> {
                    logger.info("تخصص '{}' مش موجود — جاري إنشاؤه تلقائيًا",
                            ANESTHESIA_SPECIALIZATION_NAME);
                    return specializationRepository.save(
                            Specialization.builder()
                                    .name(ANESTHESIA_SPECIALIZATION_NAME)
                                    .isActive(true)
                                    .build()
                    );
                });
    }

    private void validateEmergencyPhone(String phone) {
        if (phone != null && !phone.isEmpty() && !phone.matches("^01[0-9]{9}$")) {
            throw new IllegalArgumentException(
                    "رقم جهة الطوارئ يجب أن يبدأ بـ 01 ويتكون من 11 رقمًا");
        }
    }

    @Override
    @Transactional
    public Doctor saveDoctor(Doctor doctor) {
        if (!isValidPhone(doctor.getDoctorPhone())) {
            throw new InvalidPhoneNumberException(
                    "رقم الهاتف يجب أن يبدأ بـ 01 ويتكون من 11 رقمًا");
        }
        if (!isValidNationalId(doctor.getDoctorNationalID())) {
            throw new InvalidNationalIdException("الرقم القومي يجب أن يتكون من 14 رقمًا");
        }
        doctorRepository.findByDoctorNationalID(doctor.getDoctorNationalID())
                .ifPresent(existing -> {
                    throw new DoctorDuplicateNationalIdException(
                            "الرقم القومي " + doctor.getDoctorNationalID() + " موجود بالفعل");
                });

        if (doctor.getDoctorRole() == null) {
            doctor.setDoctorRole(DoctorRole.SURGEON);
        }
        if (doctor.getDoctorRole() == DoctorRole.ANESTHESIOLOGIST
                && (doctor.getSpecialization() == null
                || doctor.getSpecialization().getId() == null)) {
            doctor.setSpecialization(getOrCreateAnesthesiaSpecialization());
        } else {
            if (doctor.getSpecialization() == null || doctor.getSpecialization().getId() == null) {
                throw new IllegalArgumentException("يجب تحديد التخصص");
            }
            Specialization specialization = specializationRepository
                    .findById(doctor.getSpecialization().getId())
                    .orElseThrow(() -> new IllegalArgumentException("التخصص غير موجود"));
            doctor.setSpecialization(specialization);
        }
        if (doctor.getIsActive() == null) doctor.setIsActive(true);
        if (doctor.getWorkStatus() == null) doctor.setWorkStatus(DoctorWorkStatus.AVAILABLE);
        validateEmergencyPhone(doctor.getEmergencyContactPhone());

        try {
            return doctorRepository.saveAndFlush(doctor);
        } catch (DataIntegrityViolationException e) {
            throw new DoctorDuplicateNationalIdException(
                    "تعارض في البيانات: الرقم القومي مسجل مسبقًا");
        }
    }

    // ✅ paginated
    @Override
    @Transactional(readOnly = true)
    public Page<Doctor> getAllDoctors(Pageable pageable) {
        return doctorRepository.findAll(pageable);
    }

    @Override
    @Transactional(readOnly = true)
    public Doctor getDoctorById(Integer id) {
        return doctorRepository.findById(id)
                .orElseThrow(() -> new DoctorNonExistException("الطبيب غير موجود برقم: " + id));
    }

    // ✅ paginated
    @Override
    @Transactional(readOnly = true)
    public Page<Doctor> searchDoctors(Integer id, String name, String phone, String nationalId,
                                      LocalDate dateOfBirth, String specialization,
                                      DoctorWorkStatus workStatus, Pageable pageable) {
        Specification<Doctor> spec = DoctorSpecification.filterDoctors(
                id, name, phone, nationalId, dateOfBirth, specialization, workStatus);
        return doctorRepository.findAll(spec, pageable);
    }

    @Override
    @Transactional(readOnly = true)
    public List<Doctor> getAllActiveDoctors() {
        return doctorRepository.findAllActive();
    }

    @Override
    @Transactional
    public Doctor updateDoctor(Integer id, Doctor doctor) {
        Doctor existing = getDoctorById(id);
        logger.debug("تحديث الطبيب ID: {}, البيانات المستلمة: {}", id, doctor);

        if (doctor.getDoctorFullName() != null) {
            existing.setDoctorFullName(doctor.getDoctorFullName());
        }
        if (doctor.getDoctorPhone() != null) {
            if (!isValidPhone(doctor.getDoctorPhone())) {
                throw new InvalidPhoneNumberException(
                        "رقم الهاتف يجب أن يبدأ بـ 01 ويتكون من 11 رقمًا");
            }
            existing.setDoctorPhone(doctor.getDoctorPhone());
        }
        if (doctor.getDoctorNationalID() != null) {
            if (!isValidNationalId(doctor.getDoctorNationalID())) {
                throw new InvalidNationalIdException("الرقم القومي يجب أن يتكون من 14 رقمًا");
            }
            if (!existing.getDoctorNationalID().equals(doctor.getDoctorNationalID())) {
                doctorRepository.findByDoctorNationalID(doctor.getDoctorNationalID())
                        .ifPresent(existingDoctor -> {
                            throw new DoctorDuplicateNationalIdException(
                                    "الرقم القومي " + doctor.getDoctorNationalID() + " موجود بالفعل");
                        });
            }
            existing.setDoctorNationalID(doctor.getDoctorNationalID());
        }
        if (doctor.getSpecialization() != null && doctor.getSpecialization().getId() != null) {
            Specialization specialization = specializationRepository
                    .findById(doctor.getSpecialization().getId())
                    .orElseThrow(() -> new IllegalArgumentException("التخصص غير موجود"));
            existing.setSpecialization(specialization);
        }
        if (doctor.getDoctorAddress() != null) existing.setDoctorAddress(doctor.getDoctorAddress());
        if (doctor.getDoctorDateOfBirth() != null) existing.setDoctorDateOfBirth(doctor.getDoctorDateOfBirth());
        if (doctor.getWorkStatus() != null) existing.setWorkStatus(doctor.getWorkStatus());
        if (doctor.getDoctorRole() != null) existing.setDoctorRole(doctor.getDoctorRole());
        if (doctor.getIsActive() != null) {
            logger.info("تحديث isActive للطبيب ID {} من {} إلى {}",
                    id, existing.getIsActive(), doctor.getIsActive());
            existing.setIsActive(doctor.getIsActive());
        }
        if (doctor.getDoctorGender() != null) existing.setDoctorGender(doctor.getDoctorGender());
        if (doctor.getSyndicateNumber() != null) existing.setSyndicateNumber(doctor.getSyndicateNumber());
        if (doctor.getHireDate() != null) existing.setHireDate(doctor.getHireDate());
        if (doctor.getLicenseExpiryDate() != null) existing.setLicenseExpiryDate(doctor.getLicenseExpiryDate());
        if (doctor.getEmergencyContactName() != null) existing.setEmergencyContactName(doctor.getEmergencyContactName());
        if (doctor.getEmergencyContactPhone() != null) {
            validateEmergencyPhone(doctor.getEmergencyContactPhone());
            existing.setEmergencyContactPhone(doctor.getEmergencyContactPhone());
        }

        try {
            Doctor updated = doctorRepository.saveAndFlush(existing);
            logger.debug("تم حفظ الطبيب المحدث: {}", updated);
            return updated;
        } catch (DataIntegrityViolationException e) {
            throw new DoctorDuplicateNationalIdException(
                    "تعارض في البيانات: الرقم القومي مسجل مسبقًا");
        }
    }

    @Override
    @Transactional
    public void deleteDoctor(Integer id) {
        Doctor doctor = getDoctorById(id);
        doctor.setIsActive(false);
        doctorRepository.save(doctor);
    }

    @Override
    @Transactional
    public void restoreDoctor(Integer id) {
        Doctor doctor = getDoctorById(id);
        doctor.setIsActive(true);
        doctorRepository.save(doctor);
    }

    @Override
    @Transactional
    public Doctor toggleDoctorStatus(Integer id) {
        Doctor doctor = getDoctorById(id);
        boolean newStatus = !doctor.getIsActive();
        doctor.setIsActive(newStatus);
        logger.info("تبديل حالة الطبيب ID {} إلى {}", id, newStatus);
        return doctorRepository.save(doctor);
    }

    @Override
    @Transactional
    public void hardDeleteDoctor(Integer id) {
        Doctor doctor = getDoctorById(id);
        doctorRepository.delete(doctor);
        logger.info("تم الحذف النهائي للطبيب ID {} — {}", id, doctor.getDoctorFullName());
    }

    @Override
    @Transactional
    public void updateWorkStatus(Integer doctorId, DoctorWorkStatus status) {
        Doctor doctor = getDoctorById(doctorId);
        doctor.setWorkStatus(status);
        doctorRepository.save(doctor);
    }

    @Override
    @Transactional(readOnly = true)
    public List<Doctor> getAvailableDoctorsBySpecialization(Integer specializationId) {
        return doctorRepository.findBySpecialization_IdAndIsActiveTrueAndWorkStatus(
                specializationId, DoctorWorkStatus.AVAILABLE);
    }

    @Override
    @Transactional(readOnly = true)
    public List<Doctor> getAvailableAnesthesiologists() {
        return doctorRepository.findByDoctorRoleAndIsActiveTrueAndWorkStatus(
                DoctorRole.ANESTHESIOLOGIST,
                DoctorWorkStatus.AVAILABLE);
    }
}
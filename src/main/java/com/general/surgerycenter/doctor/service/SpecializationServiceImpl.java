package com.general.surgerycenter.doctor.service;

import com.general.surgerycenter.doctor.entity.Specialization;
import com.general.surgerycenter.doctor.exception.SpecializationDuplicateException;
import com.general.surgerycenter.doctor.exception.SpecializationInUseException;
import com.general.surgerycenter.doctor.exception.SpecializationNotFoundException;
import com.general.surgerycenter.doctor.repository.DoctorRepository;
import com.general.surgerycenter.doctor.repository.SpecializationRepository;
import com.general.surgerycenter.doctor.specification.SpecializationSpecification;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class SpecializationServiceImpl implements SpecializationService {

    @Autowired
    private SpecializationRepository specializationRepository;

    @Autowired
    private DoctorRepository doctorRepository;

    // ✅ paginated
    @Override
    @Transactional(readOnly = true)
    public Page<Specialization> getAllSpecializations(Pageable pageable) {
        return specializationRepository.findAll(pageable);
    }

    @Override
    @Transactional(readOnly = true)
    public List<Specialization> getAllActiveSpecializations() {
        return specializationRepository.findAllByIsActiveTrue();
    }

    @Override
    @Transactional(readOnly = true)
    public Specialization getSpecializationById(Integer id) {
        return specializationRepository.findById(id)
                .orElseThrow(() -> new SpecializationNotFoundException(
                        "التخصص غير موجود برقم: " + id));
    }

    @Override
    @Transactional
    public Specialization addSpecialization(Specialization specialization) {
        if (specializationRepository.existsByName(specialization.getName())) {
            throw new SpecializationDuplicateException(
                    "التخصص \"" + specialization.getName() + "\" موجود مسبقاً");
        }
        if (specialization.getIsActive() == null) {
            specialization.setIsActive(true);
        }
        try {
            return specializationRepository.saveAndFlush(specialization);
        } catch (DataIntegrityViolationException e) {
            throw new SpecializationDuplicateException(
                    "التخصص \"" + specialization.getName() + "\" موجود مسبقاً");
        }
    }

    @Override
    @Transactional
    public Specialization updateSpecialization(Integer id, Specialization specialization) {
        Specialization existing = getSpecializationById(id);
        if (specialization.getName() != null && !specialization.getName().isEmpty()) {
            if (!existing.getName().equals(specialization.getName()) &&
                    specializationRepository.existsByName(specialization.getName())) {
                throw new SpecializationDuplicateException(
                        "التخصص \"" + specialization.getName() + "\" موجود مسبقاً");
            }
            existing.setName(specialization.getName());
        }
        if (specialization.getIsActive() != null) {
            existing.setIsActive(specialization.getIsActive());
        }
        try {
            return specializationRepository.saveAndFlush(existing);
        } catch (DataIntegrityViolationException e) {
            throw new SpecializationDuplicateException(
                    "التخصص \"" + existing.getName() + "\" موجود مسبقاً");
        }
    }

    @Override
    @Transactional
    public void deleteSpecialization(Integer id) {
        Specialization specialization = getSpecializationById(id);
        specialization.setIsActive(false);
        specializationRepository.save(specialization);
    }

    // ✅ paginated
    @Override
    @Transactional(readOnly = true)
    public Page<Specialization> searchSpecializations(Integer id, String name, Boolean isActive,
                                                      Pageable pageable) {
        return specializationRepository.findAll(
                SpecializationSpecification.filterSpecializations(id, name, isActive),
                pageable
        );
    }

    @Override
    @Transactional
    public void hardDeleteSpecialization(Integer id) {
        Specialization specialization = specializationRepository.findById(id)
                .orElseThrow(() -> new SpecializationNotFoundException(
                        "التخصص غير موجود برقم: " + id));

        if (doctorRepository.existsBySpecialization_Id(id)) {
            throw new SpecializationInUseException(
                    "لا يمكن الحذف النهائي: يوجد أطباء مرتبطون بهذا التخصص. " +
                            "انقل الأطباء لتخصص آخر أو استخدم خيار التعطيل."
            );
        }
        specializationRepository.delete(specialization);
    }

    @Override
    @Transactional
    public Specialization toggleSpecializationStatus(Integer id) {
        Specialization specialization = getSpecializationById(id);
        specialization.setIsActive(!specialization.getIsActive());
        return specializationRepository.save(specialization);
    }
}
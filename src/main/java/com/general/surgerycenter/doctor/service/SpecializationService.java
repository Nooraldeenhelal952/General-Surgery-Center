package com.general.surgerycenter.doctor.service;

import com.general.surgerycenter.doctor.entity.Specialization;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.List;

public interface SpecializationService {

    // ✅ paginated
    Page<Specialization> getAllSpecializations(Pageable pageable);

    // List — للـ dropdowns
    List<Specialization> getAllActiveSpecializations();

    Specialization getSpecializationById(Integer id);

    Specialization addSpecialization(Specialization specialization);

    Specialization updateSpecialization(Integer id, Specialization specialization);

    void deleteSpecialization(Integer id);

    // ✅ paginated
    Page<Specialization> searchSpecializations(Integer id, String name, Boolean isActive,
                                               Pageable pageable);

    void hardDeleteSpecialization(Integer id);

    Specialization toggleSpecializationStatus(Integer id);
}
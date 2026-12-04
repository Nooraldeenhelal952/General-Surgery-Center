package com.general.surgerycenter.doctor.repository;

import com.general.surgerycenter.doctor.entity.Specialization;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface SpecializationRepository extends JpaRepository<Specialization, Integer>,
        JpaSpecificationExecutor<Specialization> {

    List<Specialization> findAllByIsActiveTrue();

    boolean existsByName(String name);

    // ✨ جديد: للبحث بالاسم (للـ auto-ensure "تخدير")
    Optional<Specialization> findByName(String name);
}
package com.general.surgerycenter.maintenance.repository;

import com.general.surgerycenter.maintenance.entity.MaintenanceType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface MaintenanceTypeRepository
        extends JpaRepository<MaintenanceType, Integer> {

    boolean existsByNameIgnoreCase(String name);

    Optional<MaintenanceType> findByNameIgnoreCase(String name);

    List<MaintenanceType> findAllByIsActiveTrueOrderByNameAsc();

    List<MaintenanceType> findAllByOrderByNameAsc();
}